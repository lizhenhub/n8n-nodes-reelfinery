import type {
	IAuthenticateGeneric,
	ICredentialTestRequest,
	ICredentialType,
	INodeProperties,
} from 'n8n-workflow';

export class ReelfineryApi implements ICredentialType {
	name = 'reelfineryApi';
	displayName = 'Reelfinery API';
	icon = {
		light: 'file:../nodes/Reelfinery/reelfinery.svg',
		dark: 'file:../nodes/Reelfinery/reelfinery.dark.svg',
	} as const;
	documentationUrl = 'https://reelfinery.com/docs/';
	properties: INodeProperties[] = [
		{
			displayName: 'API Key',
			name: 'apiKey',
			type: 'string',
			typeOptions: { password: true },
			default: '',
			required: true,
			description: 'Your Reelfinery API key. Sign in at reelfinery.com, open Account, and copy the key that starts with rfk_. New accounts include 100 free credits.',
		},
	];

	authenticate: IAuthenticateGeneric = {
		type: 'generic',
		properties: {
			headers: {
				Authorization: '=Bearer {{$credentials.apiKey}}',
			},
		},
	};

	test: ICredentialTestRequest = {
		request: {
			baseURL: 'https://reelfinery.com',
			url: '/api/v1/me',
			method: 'GET',
		},
	};
}
