import type {
	IDataObject,
	IHookFunctions,
	INodeType,
	INodeTypeDescription,
	IWebhookFunctions,
	IWebhookResponseData,
} from 'n8n-workflow';
import { NodeConnectionTypes, requestPath } from 'n8n-workflow';

import { EVENTS, getSetNewsApiRequest } from './GenericFunctions';

/**
 * Instant trigger. When the workflow is switched on (or "Listen for test event" is clicked)
 * the node subscribes its webhook address to the chosen GetSetNews event with POST /hooks,
 * and removes it with DELETE /hooks/{id} when switched off.
 */
export class GetSetNewsTrigger implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'GetSetNews Trigger',
		name: 'getSetNewsTrigger',
		icon: { light: 'file:getsetnews.svg', dark: 'file:getsetnews.dark.svg' },
		group: ['trigger'],
		version: 1,
		subtitle: '={{$parameter["event"]}}',
		description: 'Starts the workflow the moment something happens in GetSetNews',
		defaults: { name: 'GetSetNews Trigger' },
		inputs: [],
		outputs: [NodeConnectionTypes.Main],
		credentials: [{ name: 'getSetNewsApi', required: true }],
		webhooks: [
			{ name: 'default', httpMethod: 'POST', responseMode: 'onReceived', path: 'webhook' },
		],
		properties: [
			{
				displayName: 'Event',
				name: 'event',
				type: 'options',
				required: true,
				default: 'contact.created',
				options: EVENTS,
			},
			{
				displayName: 'Options',
				name: 'options',
				type: 'collection',
				placeholder: 'Add option',
				default: {},
				displayOptions: { show: { event: ['contact.tag_added'] } },
				options: [
					{
						displayName: 'Only for Tag',
						name: 'tag',
						type: 'string',
						default: '',
						description: 'Start only when this tag is added. Leave unset to start for every tag.',
					},
				],
			},
		],
	};

	webhookMethods = {
		default: {
			async checkExists(this: IHookFunctions): Promise<boolean> {
				const data = this.getWorkflowStaticData('node');
				const url = this.getNodeWebhookUrl('default');
				const event = this.getNodeParameter('event') as string;
				const hooks = ((await getSetNewsApiRequest.call(this, 'GET', requestPath`/hooks`)) ??
					[]) as IDataObject[];
				const found = hooks.find((hook) => hook.target_url === url && hook.event === event);
				if (found) {
					data.hookId = found.id;
					return true;
				}
				delete data.hookId;
				return false;
			},
			async create(this: IHookFunctions): Promise<boolean> {
				const data = this.getWorkflowStaticData('node');
				const hook = (await getSetNewsApiRequest.call(this, 'POST', requestPath`/hooks`, {
					event: this.getNodeParameter('event') as string,
					target_url: this.getNodeWebhookUrl('default'),
				})) as IDataObject | null;
				if (!hook?.id) return false;
				data.hookId = hook.id;
				return true;
			},
			async delete(this: IHookFunctions): Promise<boolean> {
				const data = this.getWorkflowStaticData('node');
				if (data.hookId !== undefined) {
					try {
						await getSetNewsApiRequest.call(this, 'DELETE', requestPath`/hooks/${data.hookId}`);
					} catch (error) {
						this.logger.warn(
							`GetSetNews could not remove webhook subscription ${String(data.hookId)}: ${(error as Error).message}`,
						);
						return false;
					}
					delete data.hookId;
				}
				return true;
			},
		},
	};

	async webhook(this: IWebhookFunctions): Promise<IWebhookResponseData> {
		const body = (this.getBodyData() ?? {}) as IDataObject;
		const event = this.getNodeParameter('event') as string;
		// GetSetNews sends one event per call; ignore anything that is not ours
		if (body.event && body.event !== event) return {};
		if (event === 'contact.tag_added') {
			const options = this.getNodeParameter('options', {}) as IDataObject;
			const want = String(options.tag ?? '')
				.trim()
				.toLowerCase();
			if (
				want !== '' &&
				String(body.tag ?? '')
					.trim()
					.toLowerCase() !== want
			)
				return {};
		}
		const item: IDataObject = { ...body };
		if (item.contact === null) delete item.contact;
		return { workflowData: [this.helpers.returnJsonArray([item])] };
	}
}
