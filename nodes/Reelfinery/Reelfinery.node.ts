import type { IExecuteFunctions, INodeExecutionData, INodeType, INodeTypeDescription, IDataObject, JsonObject } from 'n8n-workflow';
import { NodeConnectionTypes, NodeApiError } from 'n8n-workflow';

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
								description: 'Nano Banana 3 is the newest. Seedream 5.5 is the cheapest. Prices per image (1k baseline where supported; higher resolutions use the official ladder): nano-banana-3 15cr · nano-banana-2.1 12cr · seedream 7cr · recraft 14cr · flux3 9cr · gpt-image 16cr · kling-image 20cr (2k min) · kling-multiview 76cr (2k, 4-image set) · grok 18cr (1k) · nano-banana-pro 42cr ($0.01 = 1 credit).',
								options: [
									{ name: 'FLUX 3.1', value: 'flux3' },
									{ name: 'GPT Image 2.6', value: 'gpt-image' },
									{ name: 'Grok', value: 'grok' },
									{ name: 'Kling Image V4', value: 'kling-image' },
									{ name: 'Kling Multi-View', value: 'kling-multiview' },
									{ name: 'Nano Banana 2.1', value: 'nano-banana-2.1' },
									{ name: 'Nano Banana 3', value: 'nano-banana-3' },
									{ name: 'Nano Banana Pro', value: 'nano-banana-pro' },
									{ name: 'Recraft V4.1', value: 'recraft' },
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
				required: true,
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
				required: true,
				description: 'Text to Video needs only a prompt; Image to Video also needs a First Frame URL',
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
				required: true,
				description: 'Price = delivered seconds × tier rate ($0.01 = 1 credit). Rates cr/s: draft 9 (cheapest, 5-20s) · grok 15 · veo-lite 15 (audio) · kling-flash 29 · standard 30 (Wan 3.0, audio) · flash 39 · veo 45 (audio) · pro 47 (Kling V4) · flux3 51 (audio) · ultra 115 (Seedance 2.6, audio) · veo-pro 120 · hailuo 84 · hailuo-pro 147. Billed on delivered seconds only; quote first with the Estimate Cost operation.',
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
							{
								displayName: 'Native Audio',
								name: 'nativeAudio',
								type: 'boolean',
								default: true,
								description: 'Whether to include native ambient audio. Only standard, veo family, ultra and flux3 support it; ignored on other tiers.',
								displayOptions: { show: { '/tier': ['standard', 'veo-lite', 'veo', 'ultra', 'veo-pro', 'flux3'] } },
							},
						],
					},
				],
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
								description: 'BGM is the cheapest (15cr flat). Lyria Pro 39cr per started minute. ElevenLabs bills per started minute (230cr/min). $0.01 = 1 credit.',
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
				required: true,
				options: CALLABLE_TOOLS.map((t) => ({ name: t, value: t })),
				displayOptions: { show: { operation: ['estimate_generation'] } },
			},
			{
				displayName: 'Tier',
				name: 'quoteTier',
				type: 'options',
				default: 'standard',
				required: true,
				description: 'Delivery tier that sets the per-second rate (video) or clone quality',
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
				displayOptions: { show: { operation: ['estimate_generation'], quoteTool: ['generate_video', 'clone_voice'] } },
			},
			{
				displayName: 'Duration (Seconds)',
				name: 'quoteDuration',
				type: 'number',
				default: 5,
				required: true,
				description: 'Length in seconds. Video and SFX are billed per delivered second; music is billed per started minute.',
				displayOptions: { show: { operation: ['estimate_generation'], quoteTool: ['generate_video', 'generate_music', 'generate_sfx', 'extend_video', 'dub_video', 'dub_video_hq', 'lipsync_video', 'lipsync_from_image', 'upscale_video', 'remove_video_background'] } },
			},
			{
				displayName: 'Model',
				name: 'quoteModel',
				type: 'options',
				default: 'nano-banana-2.1',
				required: true,
				description: 'Image model. Each has a fixed per-image price.',
				options: [
					{ name: 'FLUX 3.1', value: 'flux3' },
					{ name: 'GPT Image 2.6', value: 'gpt-image' },
					{ name: 'Grok', value: 'grok' },
					{ name: 'Kling Image V4', value: 'kling-image' },
					{ name: 'Kling Multi-View', value: 'kling-multiview' },
					{ name: 'Nano Banana 2.1', value: 'nano-banana-2.1' },
					{ name: 'Nano Banana 3', value: 'nano-banana-3' },
					{ name: 'Nano Banana Pro', value: 'nano-banana-pro' },
					{ name: 'Recraft V4.1', value: 'recraft' },
					{ name: 'Seedream 5.5', value: 'seedream' },
				],
				displayOptions: { show: { operation: ['estimate_generation'], quoteTool: ['generate_image'] } },
			},
			{
				displayName: 'Engine',
				name: 'quoteEngine',
				type: 'options',
				default: 'bgm',
				required: true,
				description: 'Engine tier that changes the flat or per-minute price',
				options: [
					{ name: 'BGM', value: 'bgm', description: 'Lowest-cost music engine (flat rate)' },
					{ name: 'ElevenLabs Music', value: 'elevenlabs', description: 'ElevenLabs music engine' },
					{ name: 'GPT Image', value: 'gptimage', description: 'Image edit engine: GPT Image' },
					{ name: 'Kontext', value: 'kontext', description: 'Image edit engine: FLUX Kontext' },
					{ name: 'Lyria', value: 'lyria', description: 'Music engine: Lyria' },
					{ name: 'Lyria Pro', value: 'lyria-pro', description: 'Music engine: Lyria Pro' },
					{ name: 'Mureka', value: 'mureka', description: 'Music engine: Mureka' },
					{ name: 'Nano Banana 3', value: 'nb3', description: 'Image edit engine: Nano Banana 3' },
					{ name: 'Nano Banana Pro', value: 'nbpro', description: 'Image edit engine: Nano Banana Pro' },
					{ name: 'Seedream', value: 'seedream', description: 'Image edit engine: Seedream' },
				],
				displayOptions: { show: { operation: ['estimate_generation'], quoteTool: ['generate_music', 'generate_song', 'edit_image'] } },
			},
			{
				displayName: 'Script Text',
				name: 'quoteText',
				type: 'string',
				typeOptions: { rows: 3 },
				default: '',
				required: true,
				description: 'Script to speak. Voice is billed per 1,000 characters; paste the real text for an exact quote.',
				displayOptions: { show: { operation: ['estimate_generation'], quoteTool: ['generate_speech', 'generate_speech_turbo', 'preview_voice'] } },
			},
			{
				displayName: 'Additional Fields',
				name: 'quoteAdditionalFields',
				type: 'fixedCollection',
				default: {},
				typeOptions: { multipleValues: false },
				description: 'Optional settings that refine the quote',
				displayOptions: { show: { operation: ['estimate_generation'] } },
				options: [
					{
						name: 'settings',
						displayName: 'Settings',
						values: [
							{
								displayName: 'HQ Voice',
								name: 'hq',
								type: 'boolean',
								default: false,
								description: 'Whether to use the ElevenLabs v4 HQ voice (35 credits per 1,000 characters)',
							},
							{
								displayName: 'Resolution',
								name: 'resolution',
								type: 'options',
								default: '720p',
								options: [
									{ name: '480p', value: '480p', description: '0.65× rate' },
									{ name: '720p', value: '720p', description: '1× base rate' },
									{ name: '1080p', value: '1080p', description: '1.8× rate' },
									{ name: '4K', value: '4k', description: '3.5× rate' },
								],
								description: 'Resolution multiplier for video: 480p 0.65×, 720p 1×, 1080p 1.8×, 4K 3.5× (Seedance 2.6 ultra: 1080p 2.5×, 4K 4×). Some tiers use a fixed resolution and ignore this.',
							},
							{
								displayName: 'Scene Count',
								name: 'sceneCount',
								type: 'number',
								default: 4,
								description: 'Number of scenes for Create Video Job estimates',
							},
							{
								displayName: 'Speech Provider',
								name: 'provider',
								type: 'options',
								default: 'turbo',
								options: [
									{ name: 'Chatterbox', value: 'chatterbox' },
									{ name: 'Gemini', value: 'gemini' },
									{ name: 'Inworld', value: 'inworld' },
									{ name: 'Inworld Max', value: 'inworldMax' },
									{ name: 'MiniMax', value: 'minimax' },
									{ name: 'Qwen3', value: 'qwen3' },
									{ name: 'Qwen3 Flash', value: 'qwen3flash' },
									{ name: 'Turbo', value: 'turbo', description: '18 credits per 1,000 characters' },
								],
								description: 'Voice provider; each has its own per-1,000-character rate',
							},
							{
								displayName: 'Video Job Stage',
								name: 'stage',
								type: 'options',
								default: 'draft',
								options: [
									{ name: 'Draft', value: 'draft', description: '480p draft render' },
									{ name: 'Finish', value: 'finish', description: '720p final render' },
								],
								description: 'Stage for Create Video Job estimates: Draft is 480p, Finish is 720p',
							},
						],
					},
				],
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
							// nativeAudio lives inside Additional Fields; default true keeps legacy behaviour
							args.nativeAudio = (settings.nativeAudio as boolean) ?? true;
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
						const quoteTool = this.getNodeParameter('quoteTool', i) as string;
						const quoteAdditional = this.getNodeParameter('quoteAdditionalFields', i, {}) as IDataObject;
						const qs = (quoteAdditional.settings as IDataObject) || {};
						const qa: IDataObject = {};
						// Only attach fields the selected tool actually bills on — mirrors estimateCredits().
						if (quoteTool === 'generate_video' || quoteTool === 'clone_voice') {
							qa.tier = this.getNodeParameter('quoteTier', i, 'standard') as string;
						}
						if (['generate_video', 'generate_music', 'generate_sfx', 'extend_video', 'dub_video', 'dub_video_hq', 'lipsync_video', 'lipsync_from_image', 'upscale_video', 'remove_video_background'].includes(quoteTool)) {
							qa.duration = this.getNodeParameter('quoteDuration', i, 5) as number;
						}
						if (quoteTool === 'generate_image') {
							qa.model = this.getNodeParameter('quoteModel', i, 'nano-banana-2.1') as string;
						}
						if (quoteTool === 'generate_music' || quoteTool === 'generate_song' || quoteTool === 'edit_image') {
							qa.engine = this.getNodeParameter('quoteEngine', i, 'bgm') as string;
						}
						if (['generate_speech', 'generate_speech_turbo', 'preview_voice'].includes(quoteTool)) {
							qa.text = this.getNodeParameter('quoteText', i, '') as string;
						}
						if (quoteTool === 'generate_video' && qs.resolution) qa.resolution = qs.resolution as string;
						if (['generate_speech', 'generate_speech_turbo', 'preview_voice'].includes(quoteTool) && qs.provider) qa.provider = qs.provider as string;
						if (quoteTool === 'generate_speech' && qs.hq) qa.hq = qs.hq as boolean;
						if (quoteTool === 'create_video_job') {
							qa.stage = (qs.stage as string) || 'draft';
							qa.sceneCount = (qs.sceneCount as number) || 4;
						}
						args = { action: quoteTool, args: qa };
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
