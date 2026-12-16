# Reelfinery n8n Workflow Templates

Ready-to-import n8n workflows built on the official
[n8n-nodes-reelfinery](https://www.npmjs.com/package/n8n-nodes-reelfinery)
community node (verified by n8n). Import the JSON in n8n
(**Workflows → Import from File**), select your Reelfinery API credential,
edit the placeholders, activate.

## Templates

### 1. Daily Product-Ad Video (`01-daily-product-ad-video.json`)
Every morning, turns a list of product photos (public URLs) into short
9:16 vertical videos. **For**: e-commerce sellers, social content batches.
Default tier is `draft` (cheapest, 9 cr/s) — raise to `standard` (30 cr/s)
for polished 720p output.

### 2. Budget-Guard Video Factory (`02-budget-guard-video-factory.json`)
Checks your credit balance first; only generates when the balance covers
the day's job, otherwise stops safely with a clear error telling you to
top up. **For**: hands-off daily content automation with zero risk of a
failed run. Shows Reelfinery's quote-first philosophy inside an automation.

### 3. RSS → Faceless Voiceover Engine (`03-rss-faceless-voiceover.json`)
Watches any RSS feed, converts new articles into clean narration scripts,
and generates turbo voiceover audio. **For**: faceless channels, podcast
pipelines, news recap channels. Replace `https://example.com/feed.xml`
with your feed.

## Before you run

1. Install the node: n8n → Settings → Community nodes → `n8n-nodes-reelfinery`.
2. Create a **Reelfinery API** credential with your API key
   (account page at reelfinery.com).
3. Free credits on sign-up; failed generations cost nothing;
   credits never expire. Pricing: https://reelfinery.com/pricing/

## Publishing

These templates are ready to submit to the official n8n template library
(n8n.io/workflows — creator hub), which is how workflows get discovered
in n8n's in-app panel.
