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

### 4. Product Feed Video Factory (`04-product-feed-video-factory.json`)
The full production pipeline: reads a Google Sheets product list, checks the
credit balance first and refuses to start a batch it cannot finish, renders
one video per `todo` row, downloads each MP4, uploads it to Google Drive,
writes status/job-id/Drive-link back to the sheet (rows flip `todo` → `done`
or `failed`), and posts a Slack batch summary. **For**: e-commerce and
marketing teams that want an end-to-end daily pipeline, not just a render
step. Integrates Reelfinery + Google Sheets + Google Drive + Slack.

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

Official entry point (per n8n's CONTRIBUTING.md): the
[n8n Creator hub](https://www.notion.so/n8n/n8n-Creator-hub-7bd2cbe0fce0449198ecb23ff4a2f76f).
Submission needs a creator account; n8n states its creator program and
template marketplace are still in development and details may change.

### Submission metadata (paste-ready)

**1. Daily Product-Ad Video**
- Title: Turn product photos into daily 9:16 video ads — Reelfinery
- Description: Every morning this workflow takes product photo URLs from a
  schedule trigger and generates short vertical video ads through the
  Reelfinery community node. Draft tier by default (cheapest per-second
  rate); switch one field to standard tier for polished 720p. Only
  successful generations are charged; failed renders cost nothing.
- Tags: AI, video generation, e-commerce, social media, scheduling
- Nodes: Schedule Trigger, Reelfinery (generate video), 6 total

**2. Budget-Guard Video Factory**
- Title: Daily video generation that never runs dry — balance check first
- Description: Checks your Reelfinery credit balance before every job and
  only generates when the balance covers the day's video, otherwise stops
  safely with a clear top-up hint. Quote-first cost control inside an
  automation — zero risk of a failed run halfway through a batch.
- Tags: AI, video generation, cost control, automation, scheduling
- Nodes: Schedule Trigger, balance check, conditional, Reelfinery, 8 total

**3. RSS → Faceless Voiceover Engine**
- Title: RSS to faceless-channel voiceover — articles become narration MP3s
- Description: Watches any RSS feed, turns new articles into clean
  narration scripts, and produces turbo voiceover audio through Reelfinery.
  Built for faceless YouTube channels, podcast pipelines and news recaps.
  Replace one placeholder URL with your feed and activate.
- Tags: AI, voiceover, TTS, RSS, content creation
- Nodes: RSS Feed Trigger, Reelfinery (speech), 6 total

### Submission checklist

0. **Resubmission note (2026-12-29):** the first portal submission
   ("Generate daily Reelfinery videos with credit-aware safeguards") came
   back as *Implement changes* — reviewer feedback was that a
   schedule-plus-one-node render is too basic. Submit template 4
   (Product Feed Video Factory) as the replacement: it is a four-service
   pipeline (Sheets → credit guard → render → Drive → Slack) with row
   write-back and a failed-branch. Update the existing portal entry's
   workflow JSON and title rather than creating a duplicate.

1. Register at the Creator hub link above and follow its current
   requirements (account and review details are maintained by n8n).
2. Export each workflow JSON from a working n8n instance (or reuse these
   files) and attach per the hub's current format.
3. Use the metadata above for title/description/tags; keep the
   `https://example.com/feed.xml` placeholder visible in template 3 so
   reviewers see it is editable.
4. Screenshots: one workflow-canvas capture per template + one result
   sample. Do not promise pricing or quotas beyond what
   reelfinery.com/pricing states.
