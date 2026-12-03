# n8n-nodes-getsetnews

This is an n8n community node. It lets you use [GetSetNews](https://getsetnews.com) email marketing in your n8n workflows.

[GetsetNews](https://getsetnews.com) is an all-in-one AI email marketing, marketing automation, sales CRM, shared support inbox, website live chat and website analytics platform by DAK Apps. Send through your own SMTP server or Amazon SES. See all [GetsetNews integrations](https://getsetnews.com/integrations/).

[n8n](https://n8n.io/) is a [fair-code licensed](https://docs.n8n.io/sustainable-use-license/) workflow automation platform.

[Installation](#installation) · [Operations](#operations) · [Credentials](#credentials) · [Compatibility](#compatibility) · [Usage](#usage) · [Resources](#resources)

## Installation

Follow the [installation guide](https://docs.n8n.io/integrations/community-nodes/installation/) in the n8n community nodes documentation. The package name is `n8n-nodes-getsetnews`.

## Operations

**GetSetNews** (also usable as a tool by the n8n AI Agent)

| Resource | Operations |
|---|---|
| Contact | Create or Update, Get (by email), Get Many, Update, Unsubscribe, Delete |
| Tag | Add to Contact, Remove From Contact, Get Many |
| Event | Track (starts automations that wait for this event) |
| List | Get Many |
| Campaign | Get (with statistics), Get Many |
| Automation | Get Many |

**GetSetNews Trigger** starts a workflow instantly when:

- a new contact is added, confirms their subscription or unsubscribes
- a tag is added to a contact (optionally only one tag)
- a contact opens an email, clicks a link, bounces or marks an email as spam
- a campaign has finished sending
- a contact enters or completes an automation

The trigger subscribes its webhook in GetSetNews when the workflow is activated and removes it when the workflow is deactivated.

## Credentials

1. Sign in to [GetSetNews](https://app.getsetnews.com) (you can [start free](https://getsetnews.com)).
2. Open **Integrations** and create an API key. A key belongs to one brand.
3. In n8n, create a **GetSetNews API** credential and paste the key.

## Compatibility

Tested with n8n 2.x. Requires Node.js 20 or later.

## Usage

- **Add new customers to a list:** Shopify / Stripe / Typeform trigger → GetSetNews: Contact → Create or Update (with lists and tags).
- **Start an automation from any app:** any trigger → GetSetNews: Event → Track (for example `purchase` or `trial_started`) → a GetSetNews automation that waits for that event sends the emails.
- **Keep your CRM in sync:** GetSetNews Trigger (Contact Unsubscribed) → update the contact in your CRM.
- **AI agents:** add the GetSetNews node as a tool to an AI Agent so it can look up, add and tag contacts.

## Resources

- [n8n community nodes documentation](https://docs.n8n.io/integrations/#community-nodes)
- [GetSetNews API documentation](https://getsetnews.com/docs/api/)
- [GetSetNews webhooks](https://getsetnews.com/docs/webhooks/)
- [GetsetNews integrations](https://getsetnews.com/integrations/)
- [GetsetNews integration docs](https://getsetnews.com/docs/integrations/)

## Development

```bash
npm ci
npm run lint
npm run build
GSN_API_KEY=emk_… npm run test:live   # runs every operation against the live API
```

Use the key of a test brand that no Zap or workflow listens to: the test adds and deletes a contact.

Releases are published to npm with provenance by the `Publish` GitHub Action when a version tag (for example `1.0.1`) is pushed.

## Version history

See [CHANGELOG.md](CHANGELOG.md).
