import type {
	IDataObject,
	IDisplayOptions,
	IExecuteFunctions,
	ILoadOptionsFunctions,
	INodeExecutionData,
	INodeProperties,
	INodePropertyOptions,
	INodeType,
	INodeTypeDescription,
	JsonObject,
} from 'n8n-workflow';
import { NodeApiError, NodeConnectionTypes, NodeOperationError, requestPath } from 'n8n-workflow';

import { getSetNewsApiRequest, toList } from './GenericFunctions';

const show = (resource: string, operation?: string | string[]): IDisplayOptions => ({
	show: {
		resource: [resource],
		...(operation ? { operation: ([] as string[]).concat(operation) } : {}),
	},
});

const emailField = (resource: string, operation: string | string[]): INodeProperties => ({
	displayName: 'Email',
	name: 'email',
	type: 'string',
	placeholder: 'name@email.com',
	default: '',
	required: true,
	displayOptions: show(resource, operation),
	description: "The contact's email address",
});

const customFieldsField = (resource: string, operation: string): INodeProperties => ({
	displayName: 'Custom Fields',
	name: 'customFields',
	type: 'fixedCollection',
	typeOptions: { multipleValues: true },
	placeholder: 'Add Custom Field',
	default: {},
	displayOptions: show(resource, operation),
	options: [
		{
			displayName: 'Field',
			name: 'field',
			values: [
				{
					displayName: 'Field Name or ID',
					name: 'key',
					type: 'options',
					typeOptions: { loadOptionsMethod: 'getFields' },
					default: '',
					description:
						'Choose from the list, or specify an ID using an <a href="https://docs.n8n.io/code/expressions/">expression</a>',
				},
				{ displayName: 'Value', name: 'value', type: 'string', default: '' },
			],
		},
	],
});

export class GetSetNews implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'GetSetNews',
		name: 'getSetNews',
		icon: { light: 'file:getsetnews.svg', dark: 'file:getsetnews.dark.svg' },
		group: ['output'],
		version: 1,
		subtitle: '={{$parameter["operation"] + ": " + $parameter["resource"]}}',
		description: 'Add contacts, tags and events in GetSetNews email marketing',
		defaults: { name: 'GetSetNews' },
		inputs: [NodeConnectionTypes.Main],
		outputs: [NodeConnectionTypes.Main],
		usableAsTool: true,
		credentials: [{ name: 'getSetNewsApi', required: true }],
		properties: [
			{
				displayName: 'Resource',
				name: 'resource',
				type: 'options',
				noDataExpression: true,
				options: [
					{ name: 'Automation', value: 'automation' },
					{ name: 'Campaign', value: 'campaign' },
					{ name: 'Contact', value: 'contact' },
					{ name: 'Event', value: 'event' },
					{ name: 'List', value: 'list' },
					{ name: 'Tag', value: 'tag' },
				],
				default: 'contact',
			},

			// ── Contact ─────────────────────────────────────────────────────
			{
				displayName: 'Operation',
				name: 'operation',
				type: 'options',
				noDataExpression: true,
				displayOptions: show('contact'),
				options: [
					{
						name: 'Create or Update',
						value: 'upsert',
						action: 'Create or update a contact',
						description:
							'Create a new record, or update the current one if it already exists (upsert)',
					},
					{
						name: 'Delete',
						value: 'delete',
						action: 'Delete a contact',
						description: 'Delete a contact for good',
					},
					{
						name: 'Get',
						value: 'get',
						action: 'Get a contact',
						description: 'Find a contact by email',
					},
					{
						name: 'Get Many',
						value: 'getAll',
						action: 'Get many contacts',
						description: 'Get many contacts',
					},
					{
						name: 'Unsubscribe',
						value: 'unsubscribe',
						action: 'Unsubscribe a contact',
						description: 'Stop all marketing emails to a contact',
					},
					{
						name: 'Update',
						value: 'update',
						action: 'Update a contact',
						description: 'Change the name, phone or custom fields of a contact',
					},
				],
				default: 'upsert',
			},
			emailField('contact', ['upsert', 'get', 'update', 'delete', 'unsubscribe']),
			{
				displayName: 'Additional Fields',
				name: 'additionalFields',
				type: 'collection',
				placeholder: 'Add Field',
				default: {},
				displayOptions: show('contact', 'upsert'),
				options: [
					{
						displayName: 'Confirmation Email',
						name: 'doubleOptin',
						type: 'options',
						default: 'list',
						options: [
							{ name: "Follow Each List's Setting", value: 'list' },
							{ name: 'Always Ask to Confirm', value: 'true' },
							{ name: 'Never Ask to Confirm', value: 'false' },
						],
						description:
							'Whether a new subscriber must click a link in an email before they are subscribed',
					},
					{ displayName: 'First Name', name: 'first_name', type: 'string', default: '' },
					{ displayName: 'Last Name', name: 'last_name', type: 'string', default: '' },
					{
						displayName: 'List Names or IDs',
						name: 'lists',
						type: 'multiOptions',
						typeOptions: { loadOptionsMethod: 'getLists' },
						default: [],
						description:
							'Lists to add the contact to. Choose from the list, or specify IDs using an <a href="https://docs.n8n.io/code/expressions/">expression</a>.',
					},
					{ displayName: 'Phone', name: 'phone', type: 'string', default: '' },
					{
						displayName: 'Subscribe Again If They Unsubscribed',
						name: 'resubscribe',
						type: 'boolean',
						default: false,
						description:
							'Whether to subscribe a contact again who unsubscribed. Only switch this on when the person has just asked to hear from you again.',
					},
					{
						displayName: 'Tags',
						name: 'tags',
						type: 'string',
						default: '',
						description: 'Comma-separated tags to add. New tags are created.',
					},
				],
			},
			customFieldsField('contact', 'upsert'),
			{
				displayName: 'Update Fields',
				name: 'updateFields',
				type: 'collection',
				placeholder: 'Add Field',
				default: {},
				displayOptions: show('contact', 'update'),
				options: [
					{ displayName: 'First Name', name: 'first_name', type: 'string', default: '' },
					{ displayName: 'Last Name', name: 'last_name', type: 'string', default: '' },
					{ displayName: 'Phone', name: 'phone', type: 'string', default: '' },
				],
			},
			customFieldsField('contact', 'update'),
			{
				displayName: 'Options',
				name: 'options',
				type: 'collection',
				placeholder: 'Add Option',
				default: {},
				displayOptions: show('contact', 'unsubscribe'),
				options: [
					{
						displayName: 'Reason',
						name: 'reason',
						type: 'string',
						default: '',
						description: "Kept in the contact's consent history",
					},
				],
			},
			{
				displayName: 'Return All',
				name: 'returnAll',
				type: 'boolean',
				default: false,
				displayOptions: show('contact', 'getAll'),
				description: 'Whether to return all results or only up to a given limit',
			},
			{
				displayName: 'Limit',
				name: 'limit',
				type: 'number',
				typeOptions: { minValue: 1 },
				default: 50,
				displayOptions: {
					show: { resource: ['contact'], operation: ['getAll'], returnAll: [false] },
				},
				description: 'Max number of results to return',
			},
			{
				displayName: 'Filters',
				name: 'filters',
				type: 'collection',
				placeholder: 'Add Filter',
				default: {},
				displayOptions: show('contact', 'getAll'),
				options: [
					{
						displayName: 'Search',
						name: 'search',
						type: 'string',
						default: '',
						description: 'Part of an email or name',
					},
					{
						displayName: 'Status',
						name: 'status',
						type: 'options',
						default: 'subscribed',
						options: [
							{ name: 'Bounced', value: 'bounced' },
							{ name: 'Complained', value: 'complained' },
							{ name: 'Pending', value: 'pending' },
							{ name: 'Subscribed', value: 'subscribed' },
							{ name: 'Unsubscribed', value: 'unsubscribed' },
						],
					},
				],
			},

			// ── Tag ─────────────────────────────────────────────────────────
			{
				displayName: 'Operation',
				name: 'operation',
				type: 'options',
				noDataExpression: true,
				displayOptions: show('tag'),
				options: [
					{
						name: 'Add to Contact',
						value: 'add',
						action: 'Add tags to a contact',
						description: 'Add tags to a contact',
					},
					{
						name: 'Get Many',
						value: 'getAll',
						action: 'Get many tags',
						description: 'Get many tags',
					},
					{
						name: 'Remove From Contact',
						value: 'remove',
						action: 'Remove tags from a contact',
						description: 'Remove tags from a contact',
					},
				],
				default: 'add',
			},
			emailField('tag', ['add', 'remove']),
			{
				displayName: 'Tags',
				name: 'tags',
				type: 'string',
				default: '',
				required: true,
				displayOptions: show('tag', 'add'),
				description: 'Comma-separated tags. New tags are created.',
			},
			{
				displayName: 'Tag Names or IDs',
				name: 'tagsToRemove',
				type: 'multiOptions',
				typeOptions: { loadOptionsMethod: 'getTags' },
				default: [],
				required: true,
				displayOptions: show('tag', 'remove'),
				description:
					'Choose from the list, or specify IDs using an <a href="https://docs.n8n.io/code/expressions/">expression</a>',
			},

			// ── Event ───────────────────────────────────────────────────────
			{
				displayName: 'Operation',
				name: 'operation',
				type: 'options',
				noDataExpression: true,
				displayOptions: show('event'),
				options: [
					{
						name: 'Track',
						value: 'track',
						action: 'Track an event',
						description:
							'Record something a contact did. Automations that wait for this event start.',
					},
				],
				default: 'track',
			},
			emailField('event', 'track'),
			{
				displayName: 'Event Name',
				name: 'eventName',
				type: 'string',
				default: '',
				required: true,
				displayOptions: show('event', 'track'),
				placeholder: 'purchase',
				description:
					'Use purchase or page_visit, or any name of your own (for example trial_started) that a Custom event automation waits for',
			},
			{
				displayName: 'Additional Fields',
				name: 'eventFields',
				type: 'collection',
				placeholder: 'Add Field',
				default: {},
				displayOptions: show('event', 'track'),
				options: [
					{
						displayName: 'Add the Contact If They Are New',
						name: 'create_contact',
						type: 'boolean',
						default: true,
						description: 'Whether to add the contact when GetSetNews does not know them yet',
					},
					{
						displayName: 'Amount',
						name: 'amount',
						type: 'number',
						default: 0,
						description: 'For purchases',
					},
					{ displayName: 'First Name', name: 'first_name', type: 'string', default: '' },
					{ displayName: 'Last Name', name: 'last_name', type: 'string', default: '' },
					{
						displayName: 'Page Address',
						name: 'url',
						type: 'string',
						default: '',
						description: 'For page visits',
					},
					{
						displayName: 'Product',
						name: 'product',
						type: 'string',
						default: '',
						description: 'For purchases',
					},
				],
			},

			// ── List ────────────────────────────────────────────────────────
			{
				displayName: 'Operation',
				name: 'operation',
				type: 'options',
				noDataExpression: true,
				displayOptions: show('list'),
				options: [
					{
						name: 'Get Many',
						value: 'getAll',
						action: 'Get many lists',
						description: 'Get many lists',
					},
				],
				default: 'getAll',
			},

			// ── Campaign ────────────────────────────────────────────────────
			{
				displayName: 'Operation',
				name: 'operation',
				type: 'options',
				noDataExpression: true,
				displayOptions: show('campaign'),
				options: [
					{
						name: 'Get',
						value: 'get',
						action: 'Get a campaign',
						description: 'Get a campaign with its statistics',
					},
					{
						name: 'Get Many',
						value: 'getAll',
						action: 'Get many campaigns',
						description: 'Get many campaigns',
					},
				],
				default: 'getAll',
			},
			{
				displayName: 'Campaign ID',
				name: 'campaignId',
				type: 'number',
				default: 0,
				required: true,
				displayOptions: show('campaign', 'get'),
			},
			{
				displayName: 'Return All',
				name: 'returnAll',
				type: 'boolean',
				default: false,
				displayOptions: show('campaign', 'getAll'),
				description: 'Whether to return all results or only up to a given limit',
			},
			{
				displayName: 'Limit',
				name: 'limit',
				type: 'number',
				typeOptions: { minValue: 1 },
				default: 50,
				displayOptions: {
					show: { resource: ['campaign'], operation: ['getAll'], returnAll: [false] },
				},
				description: 'Max number of results to return',
			},

			// ── Automation ──────────────────────────────────────────────────
			{
				displayName: 'Operation',
				name: 'operation',
				type: 'options',
				noDataExpression: true,
				displayOptions: show('automation'),
				options: [
					{
						name: 'Get Many',
						value: 'getAll',
						action: 'Get many automations',
						description: 'Get many automations',
					},
				],
				default: 'getAll',
			},
		],
	};

	methods = {
		loadOptions: {
			async getLists(this: ILoadOptionsFunctions): Promise<INodePropertyOptions[]> {
				const rows = ((await getSetNewsApiRequest.call(this, 'GET', requestPath`/lists`)) ??
					[]) as IDataObject[];
				return rows.map((row) => ({ name: String(row.name), value: Number(row.id) }));
			},
			async getTags(this: ILoadOptionsFunctions): Promise<INodePropertyOptions[]> {
				const rows = ((await getSetNewsApiRequest.call(this, 'GET', requestPath`/tags`)) ??
					[]) as IDataObject[];
				return rows.map((row) => ({ name: String(row.name), value: String(row.name) }));
			},
			async getFields(this: ILoadOptionsFunctions): Promise<INodePropertyOptions[]> {
				const rows = ((await getSetNewsApiRequest.call(this, 'GET', requestPath`/fields`)) ??
					[]) as IDataObject[];
				return rows.map((row) => ({
					name: String(row.label),
					value: String(row.key),
					description: String(row.type ?? ''),
				}));
			},
		},
	};

	async execute(this: IExecuteFunctions): Promise<INodeExecutionData[][]> {
		const items = this.getInputData();
		const out: INodeExecutionData[] = [];

		const customValues = (i: number): IDataObject => {
			const collection = this.getNodeParameter('customFields', i, {}) as {
				field?: Array<{ key?: string; value?: unknown }>;
			};
			const values: IDataObject = {};
			for (const field of collection.field ?? []) {
				if (field.key) {
					values[field.key] = String(
						field.value === undefined || field.value === null ? '' : field.value,
					);
				}
			}
			return values;
		};

		const findContact = async (email: string): Promise<IDataObject | null> => {
			const rows = (await getSetNewsApiRequest.call(
				this,
				'GET',
				requestPath`/contacts`,
				undefined,
				{
					email: String(email).trim(),
				},
			)) as IDataObject[] | null;
			return (rows ?? [])[0] ?? null;
		};

		const mustFind = async (email: string, i: number): Promise<IDataObject> => {
			const contact = await findContact(email);
			if (!contact) {
				throw new NodeOperationError(
					this.getNode(),
					`GetSetNews has no contact with the email ${email}`,
					{
						itemIndex: i,
						description: 'Add the contact first, for example with Contact → Create or Update.',
					},
				);
			}
			return contact;
		};

		for (let i = 0; i < items.length; i++) {
			try {
				const resource = this.getNodeParameter('resource', i) as string;
				const operation = this.getNodeParameter('operation', i) as string;
				let result: IDataObject | IDataObject[] = {};

				if (resource === 'contact') {
					if (operation === 'upsert') {
						const email = this.getNodeParameter('email', i) as string;
						const add = this.getNodeParameter('additionalFields', i, {}) as IDataObject;
						const body: IDataObject = { email, consent_text: 'Added through n8n' };
						for (const key of ['first_name', 'last_name', 'phone']) {
							if (add[key]) body[key] = add[key];
						}
						const lists = (add.lists ?? []) as Array<string | number>;
						if (lists.length) body.lists = lists.map(Number);
						const tags = toList(add.tags);
						if (tags.length) body.tags = tags;
						if (add.doubleOptin === 'true' || add.doubleOptin === 'false') {
							body.double_optin = add.doubleOptin === 'true';
						}
						if (add.resubscribe) body.resubscribe = true;
						const fields = customValues(i);
						if (Object.keys(fields).length) body.fields = fields;

						const res = ((await getSetNewsApiRequest.call(
							this,
							'POST',
							requestPath`/subscribe`,
							body,
						)) ?? {}) as IDataObject;
						const contact = res.contact_id
							? ((await getSetNewsApiRequest.call(
									this,
									'GET',
									requestPath`/contacts/${res.contact_id}`,
								)) as IDataObject)
							: {};
						result = {
							...contact,
							id: res.contact_id ?? contact.id,
							result: res.state,
							reason: res.reason ?? '',
						};
					} else if (operation === 'get') {
						const contact = await findContact(this.getNodeParameter('email', i) as string);
						result = contact ?? [];
					} else if (operation === 'getAll') {
						const returnAll = this.getNodeParameter('returnAll', i) as boolean;
						const limit = returnAll ? Infinity : (this.getNodeParameter('limit', i) as number);
						const filters = this.getNodeParameter('filters', i, {}) as IDataObject;
						const rows: IDataObject[] = [];
						for (let page = 1; ; page++) {
							const qs: IDataObject = { page, per_page: 100 };
							if (filters.search) qs.search = filters.search;
							if (filters.status) qs.status = filters.status;
							const res = (await getSetNewsApiRequest.call(
								this,
								'GET',
								requestPath`/contacts`,
								undefined,
								qs,
							)) as IDataObject | null;
							rows.push(...((res?.items ?? []) as IDataObject[]));
							if (rows.length >= limit || !res || page >= Number(res.last_page ?? 1)) break;
						}
						result = returnAll ? rows : rows.slice(0, limit);
					} else if (operation === 'update') {
						const contact = await mustFind(this.getNodeParameter('email', i) as string, i);
						const body: IDataObject = {
							...(this.getNodeParameter('updateFields', i, {}) as IDataObject),
						};
						const fields = customValues(i);
						if (Object.keys(fields).length) body.fields = fields;
						result = (await getSetNewsApiRequest.call(
							this,
							'PATCH',
							requestPath`/contacts/${contact.id}`,
							body,
						)) as IDataObject;
					} else if (operation === 'delete') {
						const contact = await mustFind(this.getNodeParameter('email', i) as string, i);
						await getSetNewsApiRequest.call(this, 'DELETE', requestPath`/contacts/${contact.id}`);
						result = { deleted: true, id: contact.id, email: contact.email };
					} else if (operation === 'unsubscribe') {
						const email = this.getNodeParameter('email', i) as string;
						const options = this.getNodeParameter('options', i, {}) as IDataObject;
						const reason = (options.reason as string) || 'Unsubscribed through n8n';
						const res = ((await getSetNewsApiRequest.call(this, 'POST', requestPath`/unsubscribe`, {
							email,
							reason,
						})) ?? {}) as IDataObject;
						result = { id: res.contact_id, email, status: res.status };
					}
				} else if (resource === 'tag') {
					if (operation === 'getAll') {
						result = (await getSetNewsApiRequest.call(
							this,
							'GET',
							requestPath`/tags`,
						)) as IDataObject[];
					} else {
						const contact = await mustFind(this.getNodeParameter('email', i) as string, i);
						const tags =
							operation === 'add'
								? toList(this.getNodeParameter('tags', i))
								: toList(this.getNodeParameter('tagsToRemove', i));
						const res = ((await getSetNewsApiRequest.call(
							this,
							'POST',
							requestPath`/contacts/${contact.id}/tags`,
							{ [operation]: tags },
						)) ?? {}) as IDataObject;
						result = { id: contact.id, email: contact.email, tags: res.tags ?? [] };
					}
				} else if (resource === 'event') {
					const email = this.getNodeParameter('email', i) as string;
					const extra = this.getNodeParameter('eventFields', i, {}) as IDataObject;
					const body: IDataObject = {
						email,
						event: this.getNodeParameter('eventName', i) as string,
						create_contact: extra.create_contact !== false,
					};
					for (const key of ['amount', 'product', 'url', 'first_name', 'last_name']) {
						if (extra[key] !== undefined && extra[key] !== null && extra[key] !== '') {
							body[key] = extra[key];
						}
					}
					const res = ((await getSetNewsApiRequest.call(
						this,
						'POST',
						requestPath`/events`,
						body,
					)) ?? {}) as IDataObject;
					result = {
						id: res.contact_id,
						email,
						event: res.event,
						automations_started: res.enrolled,
					};
				} else if (resource === 'list') {
					result = (await getSetNewsApiRequest.call(
						this,
						'GET',
						requestPath`/lists`,
					)) as IDataObject[];
				} else if (resource === 'campaign') {
					if (operation === 'get') {
						const id = this.getNodeParameter('campaignId', i) as number;
						result = (await getSetNewsApiRequest.call(
							this,
							'GET',
							requestPath`/campaigns/${id}`,
						)) as IDataObject;
					} else {
						const returnAll = this.getNodeParameter('returnAll', i, false) as boolean;
						const limit = returnAll ? Infinity : (this.getNodeParameter('limit', i) as number);
						const campaigns: IDataObject[] = [];
						// Newest first, at most 100 per request: `before` asks for the ones older than an ID
						while (campaigns.length < limit) {
							const pageSize = Math.min(100, limit - campaigns.length);
							const qs: IDataObject = { limit: pageSize };
							if (campaigns.length) qs.before = campaigns[campaigns.length - 1].id;
							const page = ((await getSetNewsApiRequest.call(
								this,
								'GET',
								requestPath`/campaigns`,
								undefined,
								qs,
							)) ?? []) as IDataObject[];
							campaigns.push(...page);
							if (page.length < pageSize) break;
						}
						result = campaigns;
					}
				} else if (resource === 'automation') {
					result = (await getSetNewsApiRequest.call(
						this,
						'GET',
						requestPath`/automations`,
					)) as IDataObject[];
				}

				const rows = Array.isArray(result) ? result : [result];
				out.push(
					...this.helpers.constructExecutionMetaData(this.helpers.returnJsonArray(rows), {
						itemData: { item: i },
					}),
				);
			} catch (error) {
				if (this.continueOnFail()) {
					out.push({ json: { error: (error as Error).message }, pairedItem: { item: i } });
					continue;
				}
				if (error instanceof NodeApiError) {
					throw new NodeApiError(this.getNode(), error as unknown as JsonObject, { itemIndex: i });
				}
				throw new NodeOperationError(this.getNode(), error as Error, { itemIndex: i });
			}
		}
		return [out];
	}
}
