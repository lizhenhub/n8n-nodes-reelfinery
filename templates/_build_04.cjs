// 生成 templates/04-product-feed-video-factory.json
// 参数结构依据 2026-12-29 实测核对：n8n.io 官方模板 #11807（Sheets v4.7 read/append、Slack v2.5、scheduleTrigger v1.3、IF v2.3）、
// #9908（splitInBatches v3）、Google Drive 官方文档（upload: inputDataFieldName/name/driveId/folderId）、
// 本地模板 01/02（reelfinery 节点 generate_video/get_credits_balance 与 artifactUrl/status/jobId 输出契约）
const fs = require('fs');

const RL_ID = (placeholder) => ({ __rl: true, mode: 'id', value: placeholder });

const colsSchema = [
  { id: 'product_name', type: 'string', display: true, required: false, displayName: 'product_name', defaultMatch: false, canBeUsedToMatch: true },
  { id: 'status', type: 'string', display: true, required: false, displayName: 'status', defaultMatch: false, canBeUsedToMatch: true },
  { id: 'job_id', type: 'string', display: true, required: false, displayName: 'job_id', defaultMatch: false, canBeUsedToMatch: true },
  { id: 'drive_link', type: 'string', display: true, required: false, displayName: 'drive_link', defaultMatch: false, canBeUsedToMatch: true },
];

const nodes = [
  {
    parameters: {
      content: [
 '### Product Feed Video Factory',
 '',
 'Turns a Google Sheets product list into finished videos, uploads each one to Google Drive, writes the results back to the sheet and posts a Slack batch summary. Credit-aware: checks the Reelfinery balance first and refuses to start a batch it cannot finish, so no run dies halfway.',
 '',
 '### Setup',
 '1. Install the community node: n8n → Settings → Community nodes → `n8n-nodes-reelfinery`.',
 '2. Create a **Reelfinery API** credential with your API key (reelfinery.com account page).',
 '3. Create a Google Sheet named "Products" with the columns:',
 '   `product_name | image_url | prompt | status | job_id | drive_link`',
 '   Fill one row per product (status = `todo`). `image_url` must be a public URL.',
 '4. Connect Google Sheets / Google Drive / Slack credentials and pick your spreadsheet, Drive folder and Slack channel in the nodes.',
 '5. Run once manually, verify rows flip to `done` with Drive links, then activate.',
 '',
 '### Cost model',
 'Default tier is `draft` (cheapest per-second rate) at 5 seconds — roughly 45 credits per video. The guard node budgets 50 credits per row; raise it if you switch to the `standard` tier. Only successful renders are charged; failed jobs cost 0 credits.',
    ].join('\n'),
    height: 900,
    width: 560,
    },
  },
  {
    parameters: {
      content: '## 1 · Read batch → credit guard',
      height: 320,
      width: 700,
    },
  },
  {
    parameters: {
      rule: { interval: [{ field: 'days', daysInterval: 1, triggerAtHour: 10, triggerAtMinute: 0 }] },
    },
    id: 'b4000000-0000-4000-8000-000000000001',
    name: 'Every Morning 10:00',
    type: 'n8n-nodes-base.scheduleTrigger',
    typeVersion: 1.2,
    position: [-160, 0],
  },
  {
    parameters: {
      documentId: RL_ID('YOUR_GOOGLE_SHEET_ID'),
      sheetName: { __rl: true, mode: 'name', value: 'Products' },
      options: {},
    },
    id: 'b4000000-0000-4000-8000-000000000002',
    name: 'Read Product Rows',
    type: 'n8n-nodes-base.googleSheets',
    typeVersion: 4.7,
    position: [80, 0],
  },
  {
    parameters: {
      options: {},
      conditions: {
        options: { version: 2, leftValue: '', caseSensitive: true, typeValidation: 'strict' },
        combinator: 'and',
        conditions: [
          {
            id: 'cond-todo',
            operator: { type: 'string', operation: 'equals' },
            leftValue: '={{ ($json.status || \'\').trim().toLowerCase() }}',
            rightValue: 'todo',
          },
        ],
      },
    },
    id: 'b4000000-0000-4000-8000-000000000003',
    name: 'Is TODO Row?',
    type: 'n8n-nodes-base.if',
    typeVersion: 2.3,
    position: [320, 0],
  },
  {
    parameters: {
      resource: 'account',
      operation: 'get_credits_balance',
    },
    id: 'b4000000-0000-4000-8000-000000000004',
    name: 'Check Credits',
    type: 'n8n-nodes-reelfinery.reelfinery',
    typeVersion: 1,
    position: [560, 0],
  },
  {
    parameters: {
      jsCode: [
 '// Credit-aware guard: only start a batch the balance can finish.',
 '// Draft tier at 5s is about 45 credits per video; budget 50 per row.',
 "const text = $json.text || '';",
 "const m = text.match(/Balance:\\s*([\\d,]+)/);",
 "const balance = m ? Number(m[1].replace(/,/g, '')) : 0;",
 "const rows = $('Is TODO Row?').all().length;",
 "const perVideo = 50;",
 "const needed = rows * perVideo;",
 "return [{ json: { balance, needed, rows, perVideo, ok: balance >= needed } }];",
      ].join('\n'),
    },
    id: 'b4000000-0000-4000-8000-000000000005',
    name: 'Guard: Balance vs Batch',
    type: 'n8n-nodes-base.code',
    typeVersion: 2,
    position: [800, 0],
  },
  {
    parameters: {
      options: {},
      conditions: {
        options: { version: 2, leftValue: '', caseSensitive: true, typeValidation: 'loose' },
        combinator: 'and',
        conditions: [
          {
            id: 'cond-ok',
            operator: { type: 'boolean', operation: 'true', singleValue: true },
            leftValue: '={{ $json.ok }}',
          },
        ],
      },
    },
    id: 'b4000000-0000-4000-8000-000000000006',
    name: 'Balance Covers Batch?',
    type: 'n8n-nodes-base.if',
    typeVersion: 2.3,
    position: [1040, 0],
  },
  {
    parameters: {
      text: "=🚫 *Reelfinery batch skipped* — balance {{ $json.balance }}cr, need {{ $json.needed }}cr for {{ $json.rows }} videos. Top up at reelfinery.com/pricing and re-activate.",
      select: 'channel',
      channelId: RL_ID('YOUR_SLACK_CHANNEL_ID'),
      otherOptions: {},
    },
    id: 'b4000000-0000-4000-8000-000000000007',
    name: 'Slack: Top-up Needed',
    type: 'n8n-nodes-base.slack',
    typeVersion: 2.5,
    position: [1280, 160],
  },
  {
    parameters: {
      jsCode: "throw new Error(`Insufficient credits: have ${$json.balance}, need ${$json.needed} for ${$json.rows} videos. Top up at reelfinery.com/pricing.`);",
    },
    id: 'b4000000-0000-4000-8000-000000000008',
    name: 'Stop: Top Up Needed',
    type: 'n8n-nodes-base.code',
    typeVersion: 2,
    position: [1520, 160],
  },
  {
    parameters: { options: {} },
    id: 'b4000000-0000-4000-8000-000000000009',
    name: 'Loop Over Products',
    type: 'n8n-nodes-base.splitInBatches',
    typeVersion: 3,
    position: [1280, -40],
  },
  {
    parameters: {
      resource: 'video',
      operation: 'generate_video',
      videoPrompt: '={{ $json.prompt }}',
      mode: 'i2v',
      firstFrame: '={{ $json.image_url }}',
      tier: 'draft',
      additionalFields: { settings: { duration: 5, aspect: '9:16' } },
    },
    id: 'b4000000-0000-4000-8000-00000000000a',
    name: 'Render Video',
    type: 'n8n-nodes-reelfinery.reelfinery',
    typeVersion: 1,
    position: [1520, -40],
  },
  {
    parameters: {
      options: {},
      conditions: {
        options: { version: 2, leftValue: '', caseSensitive: true, typeValidation: 'loose' },
        combinator: 'and',
        conditions: [
          {
            id: 'cond-url',
            operator: { type: 'string', operation: 'notEmpty', singleValue: true },
            leftValue: '={{ $json.artifactUrl }}',
          },
        ],
      },
    },
    id: 'b4000000-0000-4000-8000-00000000000b',
    name: 'Render Completed?',
    type: 'n8n-nodes-base.if',
    typeVersion: 2.3,
    position: [1760, -40],
  },
  {
    parameters: {
      url: '={{ $json.artifactUrl }}',
      options: { response: { response: { responseFormat: 'file' } } },
    },
    id: 'b4000000-0000-4000-8000-00000000000c',
    name: 'Download MP4',
    type: 'n8n-nodes-base.httpRequest',
    typeVersion: 4.2,
    position: [2000, -120],
  },
  {
    parameters: {
      resource: 'file',
      operation: 'upload',
      inputDataFieldName: 'data',
      name: '={{ ($("Loop Over Products").item.json.product_name || "video") + "-" + ($json.jobId || Date.now()) + ".mp4" }}',
      driveId: { __rl: true, mode: 'id', value: 'My Drive' },
      folderId: RL_ID('YOUR_DRIVE_FOLDER_ID'),
      options: {},
    },
    id: 'b4000000-0000-4000-8000-00000000000d',
    name: 'Upload to Drive',
    type: 'n8n-nodes-base.googleDrive',
    typeVersion: 3,
    position: [2240, -120],
  },
  {
    parameters: {
      operation: 'appendOrUpdate',
      documentId: RL_ID('YOUR_GOOGLE_SHEET_ID'),
      sheetName: { __rl: true, mode: 'name', value: 'Products' },
      columns: {
        mappingMode: 'defineBelow',
        value: {
          product_name: '={{ $("Loop Over Products").item.json.product_name }}',
          status: 'done',
          job_id: '={{ $("Render Completed?").item.json.jobId }}',
          drive_link: '={{ $json.webViewLink }}',
        },
        matchingColumns: ['product_name'],
        schema: colsSchema,
      },
      options: {},
    },
    id: 'b4000000-0000-4000-8000-00000000000e',
    name: 'Mark Row Done',
    type: 'n8n-nodes-base.googleSheets',
    typeVersion: 4.7,
    position: [2480, -120],
  },
  {
    parameters: {
      operation: 'appendOrUpdate',
      documentId: RL_ID('YOUR_GOOGLE_SHEET_ID'),
      sheetName: { __rl: true, mode: 'name', value: 'Products' },
      columns: {
        mappingMode: 'defineBelow',
        value: {
          product_name: '={{ $("Loop Over Products").item.json.product_name }}',
          status: 'failed',
          job_id: '={{ $json.jobId || "n/a" }}',
          drive_link: '',
        },
        matchingColumns: ['product_name'],
        schema: colsSchema,
      },
      options: {},
    },
    id: 'b4000000-0000-4000-8000-00000000000f',
    name: 'Mark Row Failed',
    type: 'n8n-nodes-base.googleSheets',
    typeVersion: 4.7,
    position: [2000, 60],
  },
  {
    parameters: {
      jsCode: [
 '// Batch summary for the Slack report.',
 'const done = $("Mark Row Done").all().length;',
 'const failed = $("Mark Row Failed").all().length;',
 "return [{ json: { done, failed } }];",
      ].join('\n'),
    },
    id: 'b4000000-0000-4000-8000-000000000010',
    name: 'Batch Summary',
    type: 'n8n-nodes-base.code',
    typeVersion: 2,
    position: [1520, -240],
  },
  {
    parameters: {
      text: "=🎬 *Reelfinery batch finished* — {{ $json.done }} uploaded to Drive, {{ $json.failed }} failed. Sheet updated with links.",
      select: 'channel',
      channelId: RL_ID('YOUR_SLACK_CHANNEL_ID'),
      otherOptions: {},
    },
    id: 'b4000000-0000-4000-8000-000000000011',
    name: 'Slack: Batch Summary',
    type: 'n8n-nodes-base.slack',
    typeVersion: 2.5,
    position: [1760, -240],
  },
];

// sticky notes need content wrapper
for (const n of nodes) {
  if (n.type === undefined) {
    n.type = 'n8n-nodes-base.stickyNote';
    n.typeVersion = 1;
    n.id = n.id || ('b4000000-0000-4000-8000-0000000000' + String(Math.floor(Math.random() * 16)).padStart(2, '0'));
    n.position = n.position || [0, -560];
    n.name = n.name || 'Sticky Note';
    n.parameters = { content: n.parameters.content, height: n.parameters.height, width: n.parameters.width, color: n.parameters.color };
  }
}
// explicit sticky positions + unique names
nodes[0].position = [-260, -640];
nodes[0].name = 'Sticky Note';
nodes[1].position = [-260, -320];
nodes[1].name = 'Sticky Note1';

const connections = {
  'Every Morning 10:00': { main: [[{ node: 'Read Product Rows', type: 'main', index: 0 }]] },
  'Read Product Rows': { main: [[{ node: 'Is TODO Row?', type: 'main', index: 0 }]] },
  'Is TODO Row?': {
    main: [
      [{ node: 'Check Credits', type: 'main', index: 0 }],
      [],
    ],
  },
  'Check Credits': { main: [[{ node: 'Guard: Balance vs Batch', type: 'main', index: 0 }]] },
  'Guard: Balance vs Batch': { main: [[{ node: 'Balance Covers Batch?', type: 'main', index: 0 }]] },
  'Balance Covers Batch?': {
    main: [
      [{ node: 'Loop Over Products', type: 'main', index: 0 }],
      [{ node: 'Slack: Top-up Needed', type: 'main', index: 0 }],
    ],
  },
  'Slack: Top-up Needed': { main: [[{ node: 'Stop: Top Up Needed', type: 'main', index: 0 }]] },
  'Loop Over Products': {
    main: [
      [{ node: 'Render Video', type: 'main', index: 0 }],
      [{ node: 'Batch Summary', type: 'main', index: 0 }],
    ],
  },
  'Render Video': { main: [[{ node: 'Render Completed?', type: 'main', index: 0 }]] },
  'Render Completed?': {
    main: [
      [{ node: 'Download MP4', type: 'main', index: 0 }],
      [{ node: 'Mark Row Failed', type: 'main', index: 0 }],
    ],
  },
  'Download MP4': { main: [[{ node: 'Upload to Drive', type: 'main', index: 0 }]] },
  'Upload to Drive': { main: [[{ node: 'Mark Row Done', type: 'main', index: 0 }]] },
  'Mark Row Done': { main: [[{ node: 'Loop Over Products', type: 'main', index: 0 }]] },
  'Mark Row Failed': { main: [[{ node: 'Loop Over Products', type: 'main', index: 0 }]] },
  'Batch Summary': { main: [[{ node: 'Slack: Batch Summary', type: 'main', index: 0 }]] },
};

const workflow = {
  name: 'Reelfinery: Product Feed Video Factory (Sheets → Videos → Drive → Slack)',
  meta: { instanceId: 'reelfinery-template-04' },
  nodes,
  connections,
  settings: { executionOrder: 'v1' },
};

fs.writeFileSync('04-product-feed-video-factory.json', JSON.stringify(workflow, null, 2) + '\n');
console.log('written', nodes.length, 'nodes');
