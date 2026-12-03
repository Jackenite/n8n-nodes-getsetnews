import type {
	IDataObject,
	IExecuteFunctions,
	IHookFunctions,
	IHttpRequestMethods,
	IHttpRequestOptions,
	ILoadOptionsFunctions,
	INodePropertyOptions,
	JsonObject,
	RequestPath,
	WithRequestTarget,
} from 'n8n-workflow';
import { NodeApiError, requestUrl } from 'n8n-workflow';

type Context = IExecuteFunctions | IHookFunctions | ILoadOptionsFunctions;

/**
 * Calls the GetSetNews API (https://api.getsetnews.com/v1) and returns the `data` part of
 * {"status":"success","data":…}. Errors carry GetSetNews' own message.
 */
export async function getSetNewsApiRequest(
	this: Context,
	method: IHttpRequestMethods,
	path: RequestPath,
	body?: IDataObject,
	qs?: IDataObject,
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
): Promise<any> {
	const options: WithRequestTarget<IHttpRequestOptions> = {
		method,
		url: requestUrl`https://api.getsetnews.com/v1${path}`,
		json: true,
		returnFullResponse: true,
		ignoreHttpStatusErrors: true,
	};
	if (body && Object.keys(body).length) options.body = body;
	if (qs && Object.keys(qs).length) options.qs = qs;

	let response: { statusCode: number; body: unknown };
	try {
		response = await this.helpers.httpRequestWithAuthentication.call(
			this,
			'getSetNewsApi',
			options,
		);
	} catch (error) {
		throw new NodeApiError(this.getNode(), error as JsonObject);
	}

	let payload = response.body as IDataObject | string | undefined;
	if (typeof payload === 'string') {
		try {
			payload = JSON.parse(payload) as IDataObject;
		} catch {
			// keep the text
		}
	}
	const data = (typeof payload === 'object' && payload !== null ? payload : {}) as IDataObject;
	const status = response.statusCode;

	if (status === 401) {
		throw new NodeApiError(this.getNode(), data as JsonObject, {
			message: 'GetSetNews did not accept this API key',
			description: 'Make a new key under Integrations in GetSetNews and update the credential.',
			httpCode: '401',
		});
	}
	if (status >= 400) {
		const message =
			typeof data.message === 'string' && data.message !== ''
				? data.message
				: `GetSetNews could not do this (HTTP ${status})`;
		let description = message;
		if (data.errors && typeof data.errors === 'object') {
			const errors = data.errors as IDataObject;
			description +=
				' ' +
				Object.keys(errors)
					.map((key) => `${key}: ${String(errors[key])}`)
					.join(' ');
		}
		throw new NodeApiError(this.getNode(), data as JsonObject, {
			message,
			description,
			httpCode: String(status),
		});
	}
	if (data.status === 'success' && 'data' in data) return data.data;
	return payload;
}

/** "a, b" or ["a", "b"] → ["a", "b"] */
export function toList(value: unknown): string[] {
	const parts = Array.isArray(value)
		? value
		: String(value === undefined || value === null ? '' : value).split(',');
	return parts.map((part) => String(part).trim()).filter((part) => part !== '');
}

/** GetSetNews events an app can subscribe to (POST /hooks). */
export const EVENTS: INodePropertyOptions[] = [
	{
		name: 'Campaign Sent',
		value: 'campaign.sent',
		description: 'A campaign has finished sending',
	},
	{
		name: 'Contact Completed Automation',
		value: 'automation.completed',
		description: 'A contact reaches the end of an automation',
	},
	{
		name: 'Contact Confirmed',
		value: 'contact.confirmed',
		description: 'A contact clicks the confirmation link in a double opt-in email',
	},
	{
		name: 'Contact Entered Automation',
		value: 'automation.entered',
		description: 'A contact enters an automation',
	},
	{
		name: 'Contact Unsubscribed',
		value: 'contact.unsubscribed',
		description: 'A contact unsubscribes',
	},
	{
		name: 'Email Bounced',
		value: 'email.bounced',
		description: 'An email to a contact bounces',
	},
	{
		name: 'Email Opened',
		value: 'email.opened',
		description: 'A contact opens a campaign email for the first time',
	},
	{
		name: 'Link Clicked',
		value: 'email.clicked',
		description: 'A contact clicks a link in an email',
	},
	{
		name: 'New Contact',
		value: 'contact.created',
		description: 'A contact is added and subscribed (form, import, API or by hand)',
	},
	{
		name: 'Spam Complaint',
		value: 'email.complained',
		description: 'A contact marks an email as spam',
	},
	{
		name: 'Tag Added to Contact',
		value: 'contact.tag_added',
		description: 'A tag is added to a contact',
	},
];
