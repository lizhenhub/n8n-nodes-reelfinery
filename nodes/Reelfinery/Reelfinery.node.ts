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
				displayName: 'Model',
				name: 'model',
				type: 'options',
				default: 'nano-banana-2.1',
				description: 'Nano-banana-2.1 (default, 12cr) | seedream (7cr, cheapest) | recraft | flux3 | gpt-image | kling-image | kling-multiview | grok | nano-banana-pro',
				options: [
					{ name: 'FLUX 3 (15cr)', value: 'flux3' },
					{ name: 'GPT Image 2.6 (16cr)', value: 'gpt-image' },
					{ name: 'Grok (24cr)', value: 'grok' },
					{ name: 'Kling Image V4 (20cr)', value: 'kling-image' },
					{ name: 'Kling Multi-View (25cr)', value: 'kling-multiview' },
					{ name: 'Nano Banana 2.1 (Default, 12cr)', value: 'nano-banana-2.1' },
					{ name: 'Nano Banana Pro (42cr)', value: 'nano-banana-pro' },
					{ name: 'Recraft (12cr)', value: 'recraft' },
					{ name: 'Seedream 5.5 (Cheapest, 7cr)', value: 'seedream' },
				],
				displayOptions: { show: { operation: ['generate_image'] } },
			},
			{
				displayName: 'Aspect Ratio',
				name: 'aspect',
				type: 'string',
				default: '1:1',
				placeholder: '1:1',
				description: 'E.g. 1:1, 16:9, 9:16. Unsupported values auto-snap to the nearest supported one.',
				displayOptions: { show: { operation: ['generate_image', 'product_photoshoot', 'edit_image'] } },
			},
			{
				displayName: 'Resolution',
				name: 'resolution',
				type: 'options',
				default: '1k',
				options: [
					{ name: '1k', value: '1k' },
					{ name: '2k', value: '2k' },
					{ name: '4k', value: '4k' },
				],
				displayOptions: { show: { operation: ['generate_image', 'product_photoshoot', 'edit_image'] } },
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
				description: 'Public URL of the first-frame image (required for image-to-video)',
				displayOptions: { show: { operation: ['generate_video'], mode: ['i2v'] } },
			},
			{
				displayName: 'Tier',
				name: 'tier',
				type: 'options',
				default: 'standard',
				description: 'Price = delivered seconds × tier rate. Quote first with the Estimate Cost operation.',
				options: [
					{ name: 'Draft (9cr/s, Cheapest)', value: 'draft' },
					{ name: 'Flash (39cr/s)', value: 'flash' },
					{ name: 'FLUX 3 (51cr/s, Audio)', value: 'flux3' },
					{ name: 'Grok (15cr/s)', value: 'grok' },
					{ name: 'Hailuo (84cr/s)', value: 'hailuo' },
					{ name: 'Hailuo Pro (147cr/s)', value: 'hailuo-pro' },
					{ name: 'Kling Flash (29cr/s)', value: 'kling-flash' },
					{ name: 'Pro (47cr/s, Kling V4)', value: 'pro' },
					{ name: 'Standard (30cr/s, with Audio)', value: 'standard' },
					{ name: 'Ultra (108cr/s, Seedance 2.5)', value: 'ultra' },
					{ name: 'Veo (45cr/s, Audio)', value: 'veo' },
					{ name: 'Veo Lite (15cr/s, Audio)', value: 'veo-lite' },
					{ name: 'Veo Pro (120cr/s)', value: 'veo-pro' },
				],
				displayOptions: { show: { operation: ['generate_video'] } },
			},
			{
				displayName: 'Duration (Seconds)',
				name: 'duration',
				type: 'number',
				default: 5,
				description: 'Supported durations vary by tier; unsupported values auto-snap. Billed on delivered seconds only.',
				displayOptions: { show: { operation: ['generate_video'] } },
			},
			{
				displayName: 'Aspect Ratio',
				name: 'videoAspect',
				type: 'string',
				default: '16:9',
				placeholder: '16:9',
				displayOptions: { show: { operation: ['generate_video'] } },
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
				displayName: 'Voice Attributes',
				name: 'attributes',
				type: 'string',
				default: '',
				description: 'Optional whitelist string, e.g. "female, low pitch, british accent". Leave empty for the default voice.',
				displayOptions: { show: { operation: ['generate_speech_turbo'] } },
			},
			{
				displayName: 'Voice ID',
				name: 'voice',
				type: 'string',
				default: '',
				description: 'Optional voice ID from List Voices. Leave empty for the default voice.',
				displayOptions: { show: { operation: ['generate_speech'] } },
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
				displayName: 'Engine',
				name: 'musicEngine',
				type: 'options',
				default: 'bgm',
				options: [
					{ name: 'BGM (15cr Flat, Cheapest)', value: 'bgm' },
					{ name: 'Lyria Pro (25cr Flat)', value: 'lyria-pro' },
					{ name: 'ElevenLabs (230cr/min)', value: 'elevenlabs' },
				],
				displayOptions: { show: { operation: ['generate_music'] } },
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
						args = {
							prompt: this.getNodeParameter('prompt', i) as string,
							model: this.getNodeParameter('model', i) as string,
							aspect: this.getNodeParameter('aspect', i) as string,
							resolution: this.getNodeParameter('resolution', i) as string,
						};
					} else if (operation === 'edit_image') {
						args = {
							image: this.getNodeParameter('image', i) as string,
							prompt: this.getNodeParameter('instruction', i) as string,
							aspect: this.getNodeParameter('aspect', i) as string,
						};
					} else if (operation === 'product_photoshoot') {
						args = {
							images: (this.getNodeParameter('images', i) as string).split(',').map((s) => s.trim()).filter(Boolean),
							prompt: this.getNodeParameter('scenePrompt', i) as string,
							aspect: this.getNodeParameter('aspect', i) as string,
						};
					} else if (operation === 'html_to_image') {
						args = { html: this.getNodeParameter('html', i) as string };
					} else {
						args = { image: this.getNodeParameter('image', i) as string };
					}
				} else if (resource === 'video') {
					if (operation === 'generate_video') {
						const mode = this.getNodeParameter('mode', i) as string;
						args = {
							prompt: this.getNodeParameter('videoPrompt', i) as string,
							mode,
							tier: this.getNodeParameter('tier', i) as string,
							duration: this.getNodeParameter('duration', i) as number,
							aspect: this.getNodeParameter('videoAspect', i) as string,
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
						const attributes = this.getNodeParameter('attributes', i) as string;
						if (attributes) args.attributes = attributes;
					} else if (operation === 'generate_speech') {
						args = { text: this.getNodeParameter('text', i) as string };
						const voice = this.getNodeParameter('voice', i) as string;
						if (voice) args.voice = voice;
					} else if (operation === 'generate_music') {
						args = {
							prompt: this.getNodeParameter('musicPrompt', i) as string,
							engine: this.getNodeParameter('musicEngine', i) as string,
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
