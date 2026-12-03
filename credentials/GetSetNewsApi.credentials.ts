import type {
	IAuthenticateGeneric,
	Icon,
	ICredentialTestRequest,
	ICredentialType,
	INodeProperties,
} from 'n8n-workflow';

export class GetSetNewsApi implements ICredentialType {
	name = 'getSetNewsApi';

	displayName = 'GetSetNews API';

	icon: Icon = {
		light: 'file:../nodes/GetSetNews/getsetnews.svg',
		dark: 'file:../nodes/GetSetNews/getsetnews.dark.svg',
	};

	documentationUrl = 'https://getsetnews.com/docs/api/';

	properties: INodeProperties[] = [
		{
			displayName: 'API Key',
			name: 'apiKey',
			type: 'string',
			typeOptions: { password: true },
			default: '',
			required: true,
			description:
				'In GetSetNews open Integrations, make an API key and paste it here. A key belongs to one brand.',
		},
	];

	authenticate: IAuthenticateGeneric = {
		type: 'generic',
		properties: {
			headers: {
				Authorization: '=Bearer {{$credentials.apiKey}}',
				Accept: 'application/json',
			},
		},
	};

	// GET /v1 answers with the brand the key belongs to
	test: ICredentialTestRequest = {
		request: {
			baseURL: 'https://api.getsetnews.com/v1',
			url: '/',
		},
	};
}
