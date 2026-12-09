import type { IExecuteFunctions, INodeExecutionData, INodeType, INodeTypeDescription, IDataObject, JsonObject } from 'n8n-workflow';
import { NodeConnectionTypes, NodeApiError, NodeOperationError } from 'n8n-workflow';

const BASE = 'https://reelfinery.com';

/** Tools that can be called through the public v1 REST API (mirrors server/studio.mjs ALLOWED). */
const CALLABLE_TOOLS = [
	'create_video_job',
	'generate_image',
	'generate_video',
	'generate_speech',
	'generate_speech_turbo',
	'generate_music',
	'generate_sfx',
	'generate_song',
	'product_photoshoot',
	'edit_image',
	'remove_background',
	'upscale_image',
	'motion_graphics',
	'render_html',
	'html_to_image',
	'estimate_generation',
	'list_voices',
	'preview_voice',
	'get_usage_report',
	'get_credits_balance',
] as const;

type CallableTool = (typeof CALLABLE_TOOLS)[number];

/**
 * Reelfinery AI media generation.
 * Every operation calls the same v1 REST endpoint used by the MCP server, so billing,
 * prompt moderation and "charged on success only" behave identically.
 */
export class Reelfinery implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'Reelfinery',
		name: 'reelfinery',
		icon: { light: 'file:reelfinery.svg', dark: 'file:reelfinery.dark.svg' },
		group: ['transform'],
		version: 1,
		subtitle: '={{$parameter["resource"] + ": " + $parameter["operation"]}}',
		description: 'Generate AI video, images, voiceovers, music and more with one Reelfinery account. Only successful generations are charged.',
		defaults: { name: 'Reelfinery' },
		usableAsTool: true,
		inputs: [NodeConnectionTypes.Main],
		outputs: [NodeConnectionTypes.Main],
		credentials: [{ name: 'reelfineryApi', required: true }],
		properties: [
			{
				displayName: 'Resource',
				name: 'resource',
				type: 'options',
				noDataExpression: true,
				options: [
					{ name: 'Image', value: 'image' },
					{ name: 'Video', value: 'video' },
					{ name: 'Audio', value: 'audio' },
					{ name: 'Account', value: 'account' },
				],
				default: 'image',
			},

			// ---------------------------------------------------------------- IMAGE
			{
				displayName: 'Operation',
				name: 'operation',
				type: 'options',
				noDataExpression: true,
				displayOptions: { show: { resource: ['image'] } },
				options: [
					{ name: 'Edit', value: 'edit_image', action: 'Edit an existing image' },
					{ name: 'Generate', value: 'generate_image', action: 'Generate an image' },
					{ name: 'HTML to Image', value: 'html_to_image', action: 'Render HTML as an image' },
					{ name: 'Product Photoshoot', value: 'product_photoshoot', action: 'Re shoot a product photo' },
					{ name: 'Remove Background', value: 'remove_background', action: 'Remove image background' },
					{ name: 'Upscale', value: 'upscale_image', action: 'Upscale an image' },
				],
				default: 'generate_image',
			},
			{
				displayName: 'Prompt',
				name: 'prompt',
				type: 'string',
				typeOptions: { rows: 3 },
				default: '',
				required: true,
				description: 'Describe what the image should show',
				displayOptions: { show: { operation: ['generate_image'] } },
			},
			{
				displayName: 'Additional Fields',
				name: 'additionalFields',
				type: 'fixedCollection',
				default: {},
				typeOptions: { multipleValues: false },
				description: 'Optional model and output settings',
				displayOptions: { show: { operation: ['generate_image'] } },
				options: [
					{
						name: 'settings',
						displayName: 'Settings',
						values: [
							{
								displayName: 'Model',
								name: 'model',
								type: 'options',
								default: 'nano-banana-2.1',
								description: 'Nano Banana 2.1 is the default. Seedream 5.5 is the cheapest. Prices per image: nano-banana-2.1 12cr · seedream 7cr · recraft 12cr · flux3 15cr · gpt-image 16cr · kling-image 20cr · kling-multiview 25cr · grok 24cr · nano-banana-pro 42cr ($0.01 = 1 credit).',
								options: [
									{ name: 'FLUX 3', value: 'flux3' },
									{ name: 'GPT Image 2.6', value: 'gpt-image' },
									{ name: 'Grok', value: 'grok' },
									{ name: 'Kling Image V4', value: 'kling-image' },
									{ name: 'Kling Multi-View', value: 'kling-multiview' },
									{ name: 'Nano Banana 2.1', value: 'nano-banana-2.1' },
									{ name: 'Nano Banana Pro', value: 'nano-banana-pro' },
									{ name: 'Recraft', value: 'recraft' },
									{ name: 'Seedream 5.5', value: 'seedream' },
								],
							},
							{
								displayName: 'Aspect Ratio',
								name: 'aspect',
								type: 'string',
								default: '1:1',
								placeholder: '1:1',
								description: 'E.g. 1:1, 16:9, 9:16. Unsupported values auto-snap to the nearest supported one.',
							},
							{
								displayName: 'Resolution',
								name: 'resolution',
								type: 'options',
								default: '1k',
								description: 'Supported values vary by model (e.g. kling-image up to 8k, seedream up to 3k). Unsupported values auto-snap to the nearest supported one.',
								options: [
									{ name: '1k', value: '1k' },
									{ name: '2k', value: '2k' },
									{ name: '4k', value: '4k' },
								],
							},
						],
					},
				],
			},
			{
				displayName: 'Additional Fields',
				name: 'additionalFields',
				type: 'fixedCollection',
				default: {},
				typeOptions: { multipleValues: false },
				description: 'Optional output settings',
				displayOptions: { show: { operation: ['edit_image', 'product_photoshoot'] } },
				options: [
					{
						name: 'settings',
						displayName: 'Settings',
						values: [
							{
								displayName: 'Aspect Ratio',
								name: 'aspect',
								type: 'string',
								default: '',
								placeholder: 'e.g. 1:1, 16:9',
								description: 'Output ratio (per engine support). Leave empty to follow the source image.',
							},
							{
								displayName: 'Resolution',
								name: 'resolution',
								type: 'string',
								default: '',
								placeholder: 'e.g. 1k, 2k, 4k',
								description: 'Per engine support (e.g. seedream 1k/1.5k/2k, gpt-image/nano-banana-pro 1k/2k/4k). Leave empty for the default.',
							},
						],
					},
				],
			},
			{
				displayName: 'Image URL',
				name: 'image',
				type: 'string',
				default: '',
				required: true,
				description: 'Public URL of the image to edit. Upload first with the Reelfinery upload_asset tool.',
				displayOptions: { show: { operation: ['edit_image', 'remove_background', 'upscale_image'] } },
			},
			{
				displayName: 'Edit Instruction',
				name: 'instruction',
				type: 'string',
				typeOptions: { rows: 3 },
				default: '',
				description: 'What to change, e.g. "remove the person" or "change background to a studio"',
				displayOptions: { show: { operation: ['edit_image'] } },
			},
			{
				displayName: 'Product Image URLs',
				name: 'images',
				type: 'string',
				default: '',
				required: true,
				description: 'Comma-separated public URLs of the product photos',
				displayOptions: { show: { operation: ['product_photoshoot'] } },
			},
			{
				displayName: 'Scene Prompt',
				name: 'scenePrompt',
				type: 'string',
				typeOptions: { rows: 3 },
				default: '',
				required: true,
				description: 'New scene, e.g. "on a marble table with morning light"',
				displayOptions: { show: { operation: ['product_photoshoot'] } },
			},
			{
				displayName: 'HTML',
				name: 'html',
				type: 'string',
				typeOptions: { rows: 5 },
				default: '',
				required: true,
				description: 'Full HTML/CSS to render. Useful for pixel-accurate branded graphics.',
				displayOptions: { show: { operation: ['html_to_image'] } },
			},

			// ---------------------------------------------------------------- VIDEO
			{
				displayName: 'Operation',
				name: 'operation',
				type: 'options',
				noDataExpression: true,
				displayOptions: { show: { resource: ['video'] } },
				options: [
					{ name: 'Create Video Job (Async)', value: 'create_video_job', action: 'Create an async video job' },
					{ name: 'Generate', value: 'generate_video', action: 'Generate a video' },
					{ name: 'Motion Graphics', value: 'motion_graphics', action: 'Create motion graphics' },
				],
				default: 'generate_video',
			},
			{
				displayName: 'Prompt',
				name: 'videoPrompt',
				type: 'string',
				typeOptions: { rows: 3 },
				default: '',
				required: true,
				description: 'Scene, action, camera and mood description',
				displayOptions: { show: { operation: ['generate_video', 'create_video_job'] } },
			},
			{
				displayName: 'Mode',
				name: 'mode',
				type: 'options',
				default: 't2v',
				options: [
					{ name: 'Text to Video', value: 't2v' },
					{ name: 'Image to Video', value: 'i2v' },
				],
				displayOptions: { show: { operation: ['generate_video'] } },
			},
			{
				displayName: 'First Frame URL',
				name: 'firstFrame',
				type: 'string',
				default: '',
				required: true,
				description: 'Public URL of the first-frame image, e.g. an output of the Image resource or the Reelfinery upload API',
				displayOptions: { show: { operation: ['generate_video'], mode: ['i2v'] } },
			},
			{
				displayName: 'Tier',
				name: 'tier',
				type: 'options',
				default: 'standard',
				description: 'Price = delivered seconds × tier rate ($0.01 = 1 credit). Rates cr/s: draft 9 (cheapest, 5-20s) · grok 15 · veo-lite 15 (audio) · kling-flash 29 · standard 30 (Wan 3.0, audio) · flash 39 · veo 45 (audio) · pro 47 (Kling V4) · flux3 51 (audio) · ultra 108 (Seedance 2.5, audio) · veo-pro 120 · hailuo 84 · hailuo-pro 147. Billed on delivered seconds only; quote first with the Estimate Cost operation.',
				options: [
					{ name: 'Draft', value: 'draft' },
					{ name: 'Flash', value: 'flash' },
					{ name: 'FLUX 3', value: 'flux3' },
					{ name: 'Grok', value: 'grok' },
					{ name: 'Hailuo', value: 'hailuo' },
					{ name: 'Hailuo Pro', value: 'hailuo-pro' },
					{ name: 'Kling Flash', value: 'kling-flash' },
					{ name: 'Pro', value: 'pro' },
					{ name: 'Standard', value: 'standard' },
					{ name: 'Ultra', value: 'ultra' },
					{ name: 'Veo', value: 'veo' },
					{ name: 'Veo Lite', value: 'veo-lite' },
					{ name: 'Veo Pro', value: 'veo-pro' },
				],
				displayOptions: { show: { operation: ['generate_video'] } },
			},
			{
				displayName: 'Additional Fields',
				name: 'additionalFields',
				type: 'fixedCollection',
				default: {},
				typeOptions: { multipleValues: false },
				description: 'Optional duration and aspect settings',
				displayOptions: { show: { operation: ['generate_video'] } },
				options: [
					{
						name: 'settings',
						displayName: 'Settings',
						values: [
							{
								displayName: 'Duration (Seconds)',
								name: 'duration',
								type: 'number',
								default: 5,
								description: 'Supported durations vary by tier (e.g. standard 2-30s, draft 5-20s); unsupported values auto-snap. Billed on delivered seconds only.',
							},
							{
								displayName: 'Aspect Ratio',
								name: 'aspect',
								type: 'string',
								default: '16:9',
								placeholder: '16:9',
								description: 'E.g. 16:9, 9:16, 1:1. Unsupported values auto-snap to the nearest supported one.',
							},
						],
					},
				],
			},
			{
				displayName: 'Native Audio',
				name: 'nativeAudio',
				type: 'boolean',
				default: true,
				description: 'Whether to include native ambient audio. Only standard, veo family, ultra and flux3 support it.',
				displayOptions: { show: { operation: ['generate_video'], tier: ['standard', 'veo-lite', 'veo', 'ultra', 'veo-pro', 'flux3'] } },
			},
			{
				displayName: 'Motion Prompt',
				name: 'motionPrompt',
				type: 'string',
				typeOptions: { rows: 3 },
				default: '',
				required: true,
				displayOptions: { show: { operation: ['motion_graphics'] } },
			},

			// ---------------------------------------------------------------- AUDIO
			{
				displayName: 'Operation',
				name: 'operation',
				type: 'options',
				noDataExpression: true,
				displayOptions: { show: { resource: ['audio'] } },
				options: [
					{ name: 'Generate Music', value: 'generate_music', action: 'Generate music' },
					{ name: 'Generate Song (with Vocals)', value: 'generate_song', action: 'Generate a song' },
					{ name: 'Generate Sound Effect', value: 'generate_sfx', action: 'Generate a sound effect' },
					{ name: 'Generate Speech (Premium)', value: 'generate_speech', action: 'Generate premium speech' },
					{ name: 'Generate Voiceover (Turbo)', value: 'generate_speech_turbo', action: 'Generate a voiceover' },
					{ name: 'List Voices', value: 'list_voices', action: 'List available voices' },
				],
				default: 'generate_speech_turbo',
			},
			{
				displayName: 'Text',
				name: 'text',
				type: 'string',
				typeOptions: { rows: 4 },
				default: '',
				required: true,
				description: 'The script to speak. Billed per 1,000 characters.',
				displayOptions: { show: { operation: ['generate_speech_turbo', 'generate_speech'] } },
			},
			{
				displayName: 'Additional Fields',
				name: 'additionalFields',
				type: 'fixedCollection',
				default: {},
				typeOptions: { multipleValues: false },
				description: 'Optional voice settings',
				displayOptions: { show: { operation: ['generate_speech_turbo'] } },
				options: [
					{
						name: 'settings',
						displayName: 'Settings',
						values: [
							{
								displayName: 'Voice Attributes',
								name: 'attributes',
								type: 'string',
								default: '',
								placeholder: 'e.g. female, low pitch, british accent',
								description: 'Optional whitelist attribute string. Leave empty for the default voice.',
							},
						],
					},
				],
			},
			{
				displayName: 'Additional Fields',
				name: 'additionalFields',
				type: 'fixedCollection',
				default: {},
				typeOptions: { multipleValues: false },
				description: 'Optional voice settings',
				displayOptions: { show: { operation: ['generate_speech'] } },
				options: [
					{
						name: 'settings',
						displayName: 'Settings',
						values: [
							{
								displayName: 'Voice ID',
								name: 'voice',
								type: 'string',
								default: '',
								placeholder: 'e.g. 21m00Tcm4TlvDq8ikWAM',
								description: 'Optional voice ID from the List Voices operation. Leave empty for the default voice.',
							},
						],
					},
				],
			},
			{
				displayName: 'Music Prompt',
				name: 'musicPrompt',
				type: 'string',
				typeOptions: { rows: 3 },
				default: '',
				required: true,
				description: 'Style, e.g. "upbeat lo-fi hip hop, 90 bpm"',
				displayOptions: { show: { operation: ['generate_music', 'generate_song', 'generate_sfx'] } },
			},
			{
				displayName: 'Additional Fields',
				name: 'additionalFields',
				type: 'fixedCollection',
				default: {},
				typeOptions: { multipleValues: false },
				description: 'Optional music engine settings',
				displayOptions: { show: { operation: ['generate_music'] } },
				options: [
					{
						name: 'settings',
						displayName: 'Settings',
						values: [
							{
								displayName: 'Engine',
								name: 'engine',
								type: 'options',
								default: 'bgm',
								description: 'BGM is the cheapest (15cr flat). Lyria Pro 25cr flat. ElevenLabs bills per minute (230cr/min). $0.01 = 1 credit.',
								options: [
									{ name: 'BGM', value: 'bgm' },
									{ name: 'Lyria Pro', value: 'lyria-pro' },
									{ name: 'ElevenLabs', value: 'elevenlabs' },
								],
							},
						],
					},
				],
			},

			// ---------------------------------------------------------------- ACCOUNT
			{
				displayName: 'Operation',
				name: 'operation',
				type: 'options',
				noDataExpression: true,
				displayOptions: { show: { resource: ['account'] } },
				options: [
					{ name: 'Get Credit Balance', value: 'get_credits_balance', action: 'Get credit balance' },
					{ name: 'Get Usage Report', value: 'get_usage_report', action: 'Get usage report' },
					{ name: 'Estimate Cost', value: 'estimate_generation', action: 'Estimate the cost of a generation' },
				],
				default: 'get_credits_balance',
			},
			{
				displayName: 'Tool to Quote',
				name: 'quoteTool',
				type: 'options',
				default: 'generate_video',
				options: CALLABLE_TOOLS.map((t) => ({ name: t, value: t })),
				displayOptions: { show: { operation: ['estimate_generation'] } },
			},
			{
				displayName: 'Args (JSON)',
				name: 'argsJson',
				type: 'string',
				typeOptions: { rows: 4 },
				default: '{}',
				description: 'JSON object of arguments for the tool being quoted, e.g. {"duration":5,"tier":"standard"}',
				displayOptions: { show: { operation: ['estimate_generation'] } },
			},
		],
	};

	async execute(this: IExecuteFunctions): Promise<INodeExecutionData[][]> {
		const items = this.getInputData();
		const returnData: INodeExecutionData[] = [];

		for (let i = 0; i < items.length; i++) {
			const resource = this.getNodeParameter('resource', i) as string;
			const operation = this.getNodeParameter('operation', i) as string;
			let tool: CallableTool = operation as CallableTool;
			let args: IDataObject = {};

			try {
				if (resource === 'image') {
					if (operation === 'generate_image') {
						const additional = this.getNodeParameter('additionalFields', i, {}) as IDataObject;
						const settings = (additional.settings as IDataObject) || {};
						args = {
							prompt: this.getNodeParameter('prompt', i) as string,
							model: (settings.model as string) || 'nano-banana-2.1',
							aspect: (settings.aspect as string) || '1:1',
							resolution: (settings.resolution as string) || '1k',
						};
					} else if (operation === 'edit_image') {
						const additional = this.getNodeParameter('additionalFields', i, {}) as IDataObject;
						const settings = (additional.settings as IDataObject) || {};
						args = {
							image: this.getNodeParameter('image', i) as string,
							prompt: this.getNodeParameter('instruction', i) as string,
						};
						if (settings.aspect) args.aspect = settings.aspect;
						if (settings.resolution) args.resolution = settings.resolution;
					} else if (operation === 'product_photoshoot') {
						const additional = this.getNodeParameter('additionalFields', i, {}) as IDataObject;
						const settings = (additional.settings as IDataObject) || {};
						args = {
							images: (this.getNodeParameter('images', i) as string).split(',').map((s) => s.trim()).filter(Boolean),
							prompt: this.getNodeParameter('scenePrompt', i) as string,
						};
						if (settings.aspect) args.aspect = settings.aspect;
						if (settings.resolution) args.resolution = settings.resolution;
					} else if (operation === 'html_to_image') {
						args = { html: this.getNodeParameter('html', i) as string };
					} else {
						args = { image: this.getNodeParameter('image', i) as string };
					}
				} else if (resource === 'video') {
					if (operation === 'generate_video') {
						const additional = this.getNodeParameter('additionalFields', i, {}) as IDataObject;
						const settings = (additional.settings as IDataObject) || {};
						const mode = this.getNodeParameter('mode', i) as string;
						args = {
							prompt: this.getNodeParameter('videoPrompt', i) as string,
							mode,
							tier: this.getNodeParameter('tier', i) as string,
							duration: (settings.duration as number) ?? 5,
							aspect: (settings.aspect as string) || '16:9',
						};
						if (mode === 'i2v') args.image = this.getNodeParameter('firstFrame', i) as string;
						const tier = args.tier as string;
						if (['standard', 'veo-lite', 'veo', 'ultra', 'veo-pro', 'flux3'].includes(tier)) {
							args.nativeAudio = this.getNodeParameter('nativeAudio', i) as boolean;
						}
					} else if (operation === 'create_video_job') {
						args = { prompt: this.getNodeParameter('videoPrompt', i) as string };
					} else {
						args = { prompt: this.getNodeParameter('motionPrompt', i) as string };
					}
				} else if (resource === 'audio') {
					if (operation === 'generate_speech_turbo') {
						args = { text: this.getNodeParameter('text', i) as string };
						const additional = this.getNodeParameter('additionalFields', i, {}) as IDataObject;
						const settings = (additional.settings as IDataObject) || {};
						const attributes = (settings.attributes as string) || '';
						if (attributes) args.attributes = attributes;
					} else if (operation === 'generate_speech') {
						args = { text: this.getNodeParameter('text', i) as string };
						const additional = this.getNodeParameter('additionalFields', i, {}) as IDataObject;
						const settings = (additional.settings as IDataObject) || {};
						const voice = (settings.voice as string) || '';
						if (voice) args.voice = voice;
					} else if (operation === 'generate_music') {
						const additional = this.getNodeParameter('additionalFields', i, {}) as IDataObject;
						const settings = (additional.settings as IDataObject) || {};
						args = {
							prompt: this.getNodeParameter('musicPrompt', i) as string,
							engine: (settings.engine as string) || 'bgm',
						};
					} else if (operation === 'generate_song' || operation === 'generate_sfx') {
						args = { prompt: this.getNodeParameter('musicPrompt', i) as string };
					}
				} else if (resource === 'account') {
					if (operation === 'estimate_generation') {
						tool = 'estimate_generation';
						const argsRaw = this.getNodeParameter('argsJson', i) as string;
						let parsed: IDataObject;
						try {
							parsed = JSON.parse(argsRaw || '{}') as IDataObject;
						} catch (error) {
							throw new NodeOperationError(this.getNode(), 'Args (JSON) is not valid JSON', {
								itemIndex: i,
								description: String(error),
							});
						}
						args = { action: this.getNodeParameter('quoteTool', i) as string, args: parsed };
					}
				}

				const response = await this.helpers.httpRequestWithAuthentication.call(this, 'reelfineryApi', {
					method: 'POST',
					baseURL: BASE,
					url: '/api/v1/call',
					body: { tool, args },
					json: true,
				});

				const body = (response ?? {}) as IDataObject;
				returnData.push({
					json: {
						tool,
						artifactUrl: body.artifactUrl ?? null,
						text: body.text ?? null,
						jobId: body.jobId ?? null,
						status: body.status ?? null,
						accountId: body.accountId ?? null,
					},
					pairedItem: { item: i },
				});
			} catch (error) {
				if (this.continueOnFail()) {
					returnData.push({ json: { tool, error: (error as Error).message }, pairedItem: { item: i } });
					continue;
				}
				throw new NodeApiError(this.getNode(), error as JsonObject, { itemIndex: i });
			}
		}

		return [returnData];
	}
}
