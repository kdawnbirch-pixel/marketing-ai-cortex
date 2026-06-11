> **Note:** Sanitized copy of a production skill file from my Claude Code workspace. Paths, credentials, and internal IDs are genericized; everything else is exactly as it runs in production.

# Skill: Blog Publish + Rank Math (Stage B of 3)
## Trigger: A content package exists (`.claude/data/blog-drafts/{slug}.md`) and needs to go into WordPress as a Rank Math-optimized draft. Also: "publish this draft to [site]".
## This is STAGE B of the blog chain: **[A Draft](blog-draft.md) → B (Publish+Rank Math) → [C QA Gate](blog-qa-gate.md)**
## Requires: App Password in `.claude/.wp-credentials.json` (REST for content + native fields) + Chrome MCP on the editor (Rank Math fields are NOT REST-exposed).

---

## WHAT THIS STAGE OWNS
B is the **deterministic** stage. It takes A's finished content and performs fixed transforms: create the WP draft, set the native fields, and set the Rank Math fields. It writes **no prose** and makes **no editorial choices** — if something reads wrong, that's an A problem, send it back.

---

## STEP 1 — Create the draft via REST (content + native fields)
Read the package frontmatter + body. Pull site creds:
```bash
creds='.claude/.wp-credentials.json'
# site/user/pass for {site}
```
- **New post:** `POST /wp-json/wp/v2/posts` with `{content, title, slug, status:"draft", categories, tags}`. (Resolve category/tag names → IDs via `/wp/v2/categories?search=` and `/wp/v2/tags?search=`. Create tags if missing. **Max 2 tags.**)
- **Rewrite (post_id present):** `POST /wp-json/wp/v2/posts/{id}` with `{content}` + title. **Never change an existing post's slug** (see [[feedback_blog_qa_gate]] slug rule). New posts only: slug = keyphrase hyphenated.
- After PUT, **re-fetch** and confirm: keyphrase count in body, both CTA markers present (PSL: 2× `wp:block {"ref":3826}`), internal-link count. If the package is missing any DOD item, STOP and return to Stage A — do not patch content here.

`<script type="application/ld+json">` (only if Kacey manually added an FAQ later) persists only if the WP user has `unfiltered_html` — the admin user does on PSL.

## STEP 2 — Set Rank Math fields (editor only — NOT REST)
Open `post.php?post={id}&action=edit`, wait ~6s for the editor.

**The anti-leak check (do this FIRST):** confirm the package keyphrase string actually appears in the title and body. The #1 historical leak was the focus keyword being set to the slug's word order instead of the phrase used in the content (Rank Math 29 vs 71 on PSL 4035). Set the keyword to the phrase that is literally in the title/body.

Set fields:
- **Focus keyword:** open the Rank Math panel (click the score pill), in the Focus Keyword field type the exact keyphrase, press Enter. To replace an existing wrong one: click its `×`, type the correct phrase, Enter.
- **SERP title / meta description:** from the package frontmatter (Edit Snippet, or the fields in the panel). Both must contain the keyphrase.
- **Save draft** (top bar button).

**FRAGILITY RULES (learned 2026-06-06):**
- **NEVER call `rankMathEditor.refresh(...)`** — it crashes the Gutenberg editor. Setting the keyword via the UI field re-runs analysis on its own.
- Read-only is safe: `wp.data.select('rank-math').getKeywords()`, and DOM `[class*="seo-check-"]` rows (only the *expanded* accordion groups render — expand Basic SEO / Additional / Title Readability / Content Readability before reading).
- If the editor crashes, reload `post.php?...` — unsaved store changes are lost, so re-do the keyword and Save again.

## STEP 3 — Schema
Rank Math's default Article schema is fine. **Do not add FAQPage schema** (no FAQ in the pipeline).

## STEP 4 — Hand off
"Stage B complete — post {id} live as draft, Rank Math {score}/100, focus keyword `{keyphrase}` set + verified. Run Stage C." Then the human does the intro voice pass + image selection in WordPress, and Stage C verifies.

## DO NOT
- Do not write or rewrite prose, invent CTAs, or add images. Do not set the focus keyword from the slug. Do not change an existing slug.
