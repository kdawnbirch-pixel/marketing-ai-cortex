> **Note:** Sanitized copy of a production skill file from my Claude Code workspace. Paths, credentials, and internal IDs are genericized; everything else is exactly as it runs in production.

# Skill: Blog QA Gate (Stage C of 3)
## This is STAGE C of the blog chain: **[A Draft](blog-draft.md) → [B Publish+Rank Math](blog-publish-rankmath.md) → C (QA Gate)**
## Trigger: A blog draft has been created/published in WordPress and needs verification before it's called "done." Run this as the LAST stage of any blog-creation flow, and any time someone says "is this post actually finished?" or a Rank Math score looks wrong.
## Sites: HSH (higherselfhub.com), PSL (purelysimpleliving.com), HFC (herfitcorner.com) — all Rank Math
## Requires: App Password in `.claude/.wp-credentials.json` (for REST content checks) + Chrome MCP on the post editor (for Rank Math score read-back)

---

## WHY THIS SKILL EXISTS
Blog creation leaks because one agent pass juggles ~8 unlike jobs and silently drops the low-salience deterministic ones (Rank Math fields, second CTA, schema). The draft *looks* finished, so the task ends. This gate is the verification step that makes "done" checkable instead of vibes-based. Nothing here is generative — it only inspects and reports.

**Founding lesson (PSL post 4035, 2026-06-06):** Rank Math sat at 29 because the focus keyword was set to `carpet cleaner homemade` (copied from the slug's word order) while the title and body used `homemade carpet cleaner`. A keyword *was* set, so a naive "is the keyword set?" check passed. The real test is whether the keyword **string actually appears in the title and content**. Fixing the order alone took the score 29 → 71. This gate must check the keyword the way Rank Math does: literal phrase match against title + body.

---

## THE DETERMINISTIC CHECKLIST (what "done" means)
Each item is PASS / FAIL / HUMAN-DEFERRED. The agent is only responsible for PASS/FAIL items. HUMAN-DEFERRED items are the owner's steps (intro voice pass, image selection) and must be *reported*, never faked.

| # | Check | How to verify | Owner |
|---|-------|---------------|-------|
| 1 | Focus keyword string appears in the **SEO title** | REST title + Rank Math serp title contain the exact keyphrase (case-insensitive) | Agent |
| 2 | Focus keyword appears in **first 10%** of content | substring check on first ~10% of stripped body | Agent |
| 3 | Focus keyword in **≥1 H2/H3** | regex over headings | Agent |
| 4 | Keyword **density 0.5%–1.5%** | count(keyphrase) / wordcount; flag if <0.5% | Agent |
| 5 | Slug contains keyword (hyphenated, same order) | compare slug to keyphrase — **only enforce on drafts; never change a published slug** | Agent (drafts only) |
| 6 | **Two CTAs** present (mid + end) | count the site's CTA marker (see below) == 2 | Agent |
| 7 | **GEO citeable definition** — bold 1-2 sentence definition of the topic in first 2-3 paragraphs, using the exact keyphrase | look for `<strong>…keyphrase…is/are…</strong>` near the top | Agent |
| 8 | **2-3 internal links** to other posts on the same site | count `<a href="https://{site}/…">` excluding affiliate/external | Agent |
| 9 | **Rank Math score ≥ target** (HSH/PSL 70+; record the number) | read score from editor | Agent |
| 10 | Keyword in **image alt text** | Rank Math `keywordInImageAlt` | **HUMAN** (image step) |
| 11 | **Content has media** (readability) | Rank Math content-readability media check | **HUMAN** (image step) |
| 12 | Intro reads human, not AI | judgment | **HUMAN** (voice pass) |

**FAQ is NOT a gated item.** FAQ sections are out of the automated pipeline by default (~80-90% of posts have none). Kacey adds a FAQ by hand on the occasional post that genuinely warrants one — and adds FAQPage schema at that time. The absence of an FAQ is a PASS, never a gap. Do not write, suggest, or flag missing FAQs.

**Pass condition:** all Agent items PASS. If image-dependent checks (11, 12) are the only reds and the score is ≥ (target − 10), report **"agent-complete, pending human images"** — that is a clean handoff, not a failure.

---

## CTA MARKERS BY SITE
- **PSL:** Kit Kickstart synced pattern → `<!-- wp:block {"ref":3826} /-->` — count must be 2.
- **HSH:** Custom HTML opt-in form (NOT FluentForms), one per freebie, posting to a FluentCRM incoming webhook (`fluentcrm=1&route=contact&hash=…`). Marker: `class="hsh-{freebie}-form"` (e.g. `hsh-wycd-form`). Count must be 2. The same form block goes in both slots. See CLAUDE.md HSH Freebie Forms table.
- **HFC:** Grow/Kit embed per site config.
Mid-post CTA goes after a value section (e.g. after the last recipe / main how-to), end CTA after the closing. Optional italic topic-specific lead-in line before each.

---

## HOW TO RUN IT

### Step 1 — REST content checks (programmatic, no browser)
Fetch the post and run the substring/count checks. Pattern (PSL example):
```bash
creds='.claude/.wp-credentials.json'
# pull site/user/pass for the site, then:
curl -s -u "$user:$pass" "$site/wp-json/wp/v2/posts/ID?context=edit" -o /tmp/post.json
```
Then in Python: load `content.raw`, strip tags, and assert checks 2-9 against the keyphrase. Report each as PASS/FAIL with the evidence (e.g. "keyphrase appears 9× = 0.55%").

### Step 2 — Rank Math read-back (browser, read-only)
Open the editor, let it load, click the score pill, and read the score + failing tests. **Read-only JS is safe; do NOT call `rankMathEditor.refresh(...)` — it crashes the editor (observed 2026-06-06).** To read failing checks, expand each panel group then:
```javascript
[...document.querySelectorAll('[class*="seo-check-"]')]
  .filter(li=>/test-fail/.test(li.className))
  .map(li=>li.className.match(/seo-check-(\w+)/)?.[1] + ': ' + li.textContent.trim())
```
Only the *expanded* accordion groups render their rows — expand Basic SEO, Additional, Title Readability, Content Readability before reading.

### Step 3 — If a deterministic check FAILS
Fix it at the right layer, then re-verify:
- **Keyword wrong/reversed (the #1 leak):** set it via the Rank Math focus-keyword UI field (remove old tag, type exact phrase, Enter). Do NOT use `rankMathEditor.refresh`. Save draft.
- **Content-level fails (CTA count, citeable definition, density, internal links):** edit `content.raw` via REST and PUT back. Re-fetch to confirm persistence. (If Kacey has manually added an FAQ section and wants FAQPage JSON-LD, that `<script type="application/ld+json">` only persists if the WP user has `unfiltered_html`.)
- **Slug (draft only):** PUT `slug` via REST.
Re-run Step 1 + 2 until all Agent items pass.

### Step 4 — Report
Output a compact table: each check, PASS/FAIL/HUMAN, the Rank Math number, and a one-line "what's left for the human." Never report "done" if any Agent item is red.

---

## OUTPUT TEMPLATE
```
POST {ID} — {title}  |  Rank Math: {score}/100
AGENT CHECKS:   {n} pass / {n} fail
  ✅ keyword-in-title, first-10%, subheading, density {x}%, slug, 2 CTAs, GEO definition, {n} internal links
  ❌ {any failing agent checks with the fix applied}
HUMAN-DEFERRED:  ⏳ image alt + content media (image step), intro voice pass
VERDICT: {all-agent-pass → "agent-complete, pending human images" | else "NOT done — fixing X"}
```
