# n8n-nodes-reelfinery

Generate AI video, images, voiceovers, music and more directly from n8n with a single Reelfinery account. Only successful generations are charged.

## Install

In n8n, go to **Settings → Community Nodes → Install** and search for `n8n-nodes-reelfinery`.

Or install from npm:

```bash
npm install n8n-nodes-reelfinery
```

## Credentials

1. Sign in at [reelfinery.com](https://reelfinery.com) and open your **Account** page.
2. Copy the API key (starts with `rfk_`). New accounts include 100 free credits.
3. In n8n, create a **Reelfinery API** credential and paste the key. The credential test calls `/api/v1/me` and is free.

## Operations

| Resource | Operations |
| --- | --- |
| Image | Generate Image, Edit Image, Product Photoshoot, Remove Background, Upscale Image, HTML to Image |
| Video | Generate Video, Create Video Job (async), Motion Graphics |
| Audio | Generate Voiceover (turbo), Generate Speech (premium), Generate Music, Generate Song, Generate Sound Effect, List Voices |
| Account | Get Credit Balance, Get Usage Report, Estimate Cost |

Every operation calls the public v1 REST API (`POST https://reelfinery.com/api/v1/call`) with the same billing, moderation and "charged on success only" rules as the MCP tools and the web studio.

Long video generations can take several minutes. Use **Estimate Cost** first to quote exact credits, and note that n8n workflows may need a longer timeout for flagship video tiers.

Estimate Cost uses typed fields — pick the tool, then only the fields that set its price appear (Tier and Duration for video, Model for images, Script Text for voice, Engine for music/edit). Optional settings live under **Additional Fields**. The quote is free and generates nothing.

## Example: generate a video

**Resource:** Video · **Operation:** Generate

| Field | Value |
| --- | --- |
| Prompt | `A golden retriever puppy chasing a red ball across a sunny lawn, handheld camera, warm light` |
| Mode | Text to Video |
| Tier | `Standard` (30cr/s, native audio) |
| Additional Fields → Duration (Seconds) | `5` |
| Additional Fields → Aspect Ratio | `16:9` |
| Additional Fields → Native Audio | `true` (only shown on tiers that support it) |

**Image → Edit** requires **Image URL** and **Edit Instruction** — the instruction is the edit prompt, so it cannot be left empty.

The node calls `POST /api/v1/call` with `{ "tool": "generate_video", "args": { "prompt": "...", "mode": "t2v", "tier": "standard", "duration": 5, "aspect": "16:9" } }` and returns one item per input:

```json
{
  "tool": "generate_video",
  "artifactUrl": "https://reelfinery.com/assets/<id>.mp4",
  "jobId": "job_9f3c1d",
  "status": "done",
  "text": null,
  "accountId": "acc_5f2c..."
}
```

- `artifactUrl` — finished MP4 URL (null until the job completes; poll or wait on the node)
- `jobId` — job ID for tracking
- `status` — job status, e.g. `done` / `processing`

If a generation fails, nothing is charged and `error` is returned on the item instead.

## Ready-made workflow templates

Import-and-run automations built on this node live in
[`templates/`](templates/) in this repository:

| Template | What it automates |
| --- | --- |
| Daily Product-Ad Video | List of product photos → short 9:16 videos, every morning |
| Budget-Guard Video Factory | Checks credit balance first; generates only when covered, stops safely otherwise |
| RSS → Faceless Voiceover Engine | Any RSS feed → narration scripts → turbo voiceover audio |

See [`templates/README.md`](templates/README.md) for setup notes.

## Development

```bash
npm install
npm run build
npm run lint
npm run dev      # local n8n with the node loaded
```

## Publishing

Releases are published from GitHub Actions with an npm provenance statement, as required for n8n verified community nodes. Configure npm Trusted Publishers for the repository with workflow file `publish.yml`, then run `npm run release`.

## License

MIT
