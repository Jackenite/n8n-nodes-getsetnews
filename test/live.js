'use strict';
/**
 * Runs every operation of the GetSetNews node and the trigger's subscribe/unsubscribe
 * against the real API, with a stand-in for n8n's execution context.
 *
 *   GSN_API_KEY=emk_… npm run test:live   (after npm run build)
 *
 * Use a test brand's key: it adds and deletes a contact called n8n-test-<time>@realtesters.xyz.
 */
const assert = require('node:assert');
const { GetSetNews } = require('../dist/nodes/GetSetNews/GetSetNews.node.js');
const { GetSetNewsTrigger } = require('../dist/nodes/GetSetNews/GetSetNewsTrigger.node.js');

const KEY = process.env.GSN_API_KEY;
const BASE = process.env.GSN_BASE || 'https://api.getsetnews.com/v1';
if (!KEY) { console.error('Set GSN_API_KEY'); process.exit(2); }

const http = async (opts) => {
  const url = new URL(String(opts.url));
  Object.entries(opts.qs || {}).forEach(([k, v]) => url.searchParams.set(k, v));
  const res = await fetch(url, {
    method: opts.method || 'GET',
    headers: { Authorization: `Bearer ${KEY}`, Accept: 'application/json', 'Content-Type': 'application/json' },
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  const text = await res.text();
  let body; try { body = JSON.parse(text); } catch (e) { body = text; }
  return { statusCode: res.status, body };
};

const context = (params, extra = {}) => Object.assign({
  getInputData: () => [{ json: {} }],
  getNodeParameter: (name, i, fallback) => (name in params ? params[name] : fallback),
  logger: { warn: () => {}, info: () => {}, debug: () => {}, error: () => {} },
  getNode: () => ({ name: 'GetSetNews', type: 'getSetNews' }),
  continueOnFail: () => false,
  helpers: {
    httpRequestWithAuthentication: (cred, opts) => http(opts),
    returnJsonArray: (rows) => rows.map((json) => ({ json })),
    constructExecutionMetaData: (items) => items,
  },
}, extra);

const node = new GetSetNews();
const run = async (params) => (await node.execute.call(context(params)))[0].map((x) => x.json);

(async () => {
  const email = `n8n-test-${Date.now()}@realtesters.xyz`;
  const step = (name) => console.log('ok -', name);

  // Never run on a key that live Zaps or workflows listen to: this test adds and deletes a
  // contact, and their steps would fail on the deleted contact (it happened on 2026-11-23).
  const hooks = await http({ url: `${BASE}/hooks` });
  const listening = ((hooks.body && hooks.body.data) || []).length;
  if (listening > 0) {
    console.error(`REFUSED: this API key has ${listening} webhook subscription(s) (Zapier, n8n...). Use a key of a test brand nothing listens to.`);
    process.exit(3);
  }

  // loadOptions
  const lists = await node.methods.loadOptions.getLists.call(context({}));
  assert(lists.length > 0, 'lists load'); step(`load lists (${lists.length})`);
  await node.methods.loadOptions.getTags.call(context({})); step('load tags');
  await node.methods.loadOptions.getFields.call(context({})); step('load custom fields');

  let r = await run({ resource: 'contact', operation: 'upsert', email,
    additionalFields: { first_name: 'Nate', last_name: 'Node', lists: [lists[0].value], tags: 'n8n, n8n-test', doubleOptin: 'false' } });
  assert.equal(r[0].email, email); assert.equal(r[0].result, 'subscribed'); assert(r[0].tags.includes('n8n-test'));
  step('contact add (subscribed, tags, list)');

  r = await run({ resource: 'contact', operation: 'get', email });
  assert.equal(r[0].email, email); step('contact get');

  r = await run({ resource: 'contact', operation: 'update', email, updateFields: { first_name: 'Nathan' } });
  assert.equal(r[0].first_name, 'Nathan'); step('contact update');

  r = await run({ resource: 'contact', operation: 'getAll', returnAll: false, limit: 3, filters: {} });
  assert(r.length >= 1 && r.length <= 3); step(`contact get many (${r.length})`);

  r = await run({ resource: 'tag', operation: 'add', email, tags: 'vip' });
  assert(r[0].tags.includes('vip')); step('tag add');
  r = await run({ resource: 'tag', operation: 'remove', email, tagsToRemove: ['vip'] });
  assert(!r[0].tags.includes('vip')); step('tag remove');
  r = await run({ resource: 'tag', operation: 'getAll' });
  assert(r.some((t) => t.name === 'n8n-test')); step('tag get many');

  r = await run({ resource: 'event', operation: 'track', email, eventName: 'n8n_test', eventFields: { amount: 5, product: 'Test' } });
  assert.equal(r[0].event, 'n8n_test'); step('event track');

  r = await run({ resource: 'list', operation: 'getAll' }); assert(r.length >= 1); step('list get many');
  r = await run({ resource: 'campaign', operation: 'getAll', limit: 2 }); step(`campaign get many (${r.length})`);
  if (r[0]) { const c = await run({ resource: 'campaign', operation: 'get', campaignId: r[0].id }); assert.equal(c[0].id, r[0].id); step('campaign get'); }
  r = await run({ resource: 'campaign', operation: 'getAll', returnAll: true });
  assert.equal(new Set(r.map((c) => c.id)).size, r.length); step(`campaign return all (${r.length})`);
  if (r.length > 1) {
    const older = await http({ url: `${BASE}/campaigns`, qs: { limit: 1, before: r[0].id } });
    assert.deepEqual(older.body.data.map((c) => c.id), [r[1].id]); step('campaign paging: before gives the next one');
  }
  {
    // more than one request: 250 made-up campaigns behind the same cursor rules
    const all = Array.from({ length: 250 }, (_, k) => ({ id: 250 - k }));
    const many = async (params) => {
      const ctx = context({ resource: 'campaign', operation: 'getAll', ...params });
      ctx.helpers.httpRequestWithAuthentication = async (cred, { qs }) => ({ statusCode: 200, body: { status: 'success',
        data: all.filter((c) => !qs.before || c.id < qs.before).slice(0, Math.min(100, qs.limit)) } });
      return (await node.execute.call(ctx))[0].map((x) => x.json.id);
    };
    assert.deepEqual(await many({ returnAll: true }), all.map((c) => c.id));
    assert.deepEqual(await many({ returnAll: false, limit: 150 }), all.slice(0, 150).map((c) => c.id));
    step('campaign paging over several pages');
  }
  r = await run({ resource: 'automation', operation: 'getAll' }); step(`automation get many (${r.length})`);

  r = await run({ resource: 'contact', operation: 'unsubscribe', email, options: { reason: 'n8n test' } });
  assert.equal(r[0].status, 'unsubscribed'); step('contact unsubscribe');

  // a missing contact gives a clear error
  await assert.rejects(run({ resource: 'tag', operation: 'add', email: `nobody-${Date.now()}@realtesters.xyz`, tags: 'x' }), /no contact/);
  step('missing contact error');

  r = await run({ resource: 'contact', operation: 'delete', email });
  assert.equal(r[0].deleted, true); step('contact delete');

  // trigger: subscribe, find, unsubscribe
  const trig = new GetSetNewsTrigger();
  const data = {};
  const hookUrl = `https://automation.123coders.com/webhook/n8n-test-${Date.now()}/webhook`;
  const tctx = context({ event: 'contact.created' }, {
    getWorkflowStaticData: () => data,
    getNodeWebhookUrl: () => hookUrl,
  });
  assert.equal(await trig.webhookMethods.default.checkExists.call(tctx), false); step('trigger: no hook yet');
  assert.equal(await trig.webhookMethods.default.create.call(tctx), true); assert(data.hookId); step(`trigger: hook created (${data.hookId})`);
  assert.equal(await trig.webhookMethods.default.checkExists.call(tctx), true); step('trigger: hook found');
  assert.equal(await trig.webhookMethods.default.delete.call(tctx), true); assert(!data.hookId); step('trigger: hook removed');
  assert.equal(await trig.webhookMethods.default.checkExists.call(tctx), false); step('trigger: gone');

  // trigger: incoming payloads
  const wh = (body, params) => trig.webhook.call(context(params, { getBodyData: () => body }));
  let w = await wh({ event: 'contact.created', contact: { email } }, { event: 'contact.created' });
  assert.equal(w.workflowData[0][0].json.contact.email, email); step('trigger: payload passed on');
  w = await wh({ event: 'contact.tag_added', tag: 'other' }, { event: 'contact.tag_added', options: { tag: 'vip' } });
  assert(!w.workflowData); step('trigger: tag filter skips other tags');
  w = await wh({ event: 'contact.tag_added', tag: 'VIP' }, { event: 'contact.tag_added', options: { tag: 'vip' } });
  assert(w.workflowData); step('trigger: tag filter keeps its tag');
  w = await wh({ event: 'contact.tag_added', tag: 'any' }, { event: 'contact.tag_added', options: {} });
  assert(w.workflowData); step('trigger: no tag option starts for every tag');

  console.log('ALL PASSED');
})().catch((e) => { console.error('FAILED:', e.message); process.exit(1); });
