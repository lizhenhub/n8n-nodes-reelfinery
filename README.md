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
