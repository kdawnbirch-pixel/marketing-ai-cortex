> **Note:** Sanitized copy of a production skill file from my Claude Code workspace. Paths, credentials, and internal IDs are genericized; everything else is exactly as it runs in production.

# Skill: Blog Draft (Stage A of 3)
## Trigger: User asks to draft / write / start a new blog post for HSH, PSL, or HFC.
## This is STAGE A of the blog chain: **A (Draft) → [B Publish+Rank Math](blog-publish-rankmath.md) → [C QA Gate](blog-qa-gate.md)**
## Output: a finished content package (Gutenberg HTML + metadata) saved to `.claude/data/blog-drafts/{slug}.md`. A does NOT touch WordPress — that's Stage B.

---

## WHAT THIS STAGE OWNS
A is the **generative** stage. Its only job is to produce *correct content* — words and judgment. It does not publish, set Rank Math, or add images. It hands a complete package to B.

The reason the old monolithic skill leaked: content-level requirements (CTAs, GEO definition, density) lived as bottom-of-file reminders and got satisficed away. Here they are the **definition-of-done** — A is not finished until every one is in the draft.

---

## INPUTS (gather before writing)
1. **Site** (HSH / PSL / HFC) → determines voice guide, CTA form, internal-link pool, categories.
2. **Target keyphrase.** Pick ONE natural phrase and commit to it. It must be a phrase you will use *verbatim* in the title and body (e.g. `homemade carpet cleaner`, not the slug order `carpet cleaner homemade`). This single decision prevents the #1 downstream leak — see [[feedback_blog_qa_gate]].
3. Run **catalog check** first: read the site's catalog (`data/blog-catalog.md` for HSH, equivalents for PSL/HFC) to confirm the topic isn't already covered.
4. Run **Pinclicks** (Pinclicks MCP connector) for the keyphrase + supporting terms and volumes. Supporting keywords are optional — drop rather than wedge (see [[feedback_supporting_keywords_optional]]).

## READ BEFORE WRITING
- Site voice guide (HSH: `resources/writing-style-guide.md`; PSL/HFC: their visual+voice files), `resources/master-blog-prompt.md`, `resources/ideal-customer-avatar.md`, the site's personal/story bank.

---

## DEFINITION OF DONE (all required — A is not complete until every box is true)
Write 1,500–1,800 words of Gutenberg block HTML in the site's voice, AND:

**Keyphrase placement**
- [ ] Exact keyphrase in the **title** (+ listicle number / power word for a 70+ headline)
- [ ] Keyphrase in the **first paragraph**
- [ ] Keyphrase in **≥1 H2**
- [ ] Keyphrase **density ~0.6–1.2%** → for a 1,600–1,800-word post that's **~10–13 uses**. Aim 0.6%+; the QA gate counts strictly, so don't sit at exactly 0.5%.

**GEO (the human-feeling kind — no FAQ)**
- [ ] **Citeable definition:** a bold 1–2 sentence definition of the topic using the exact keyphrase, in the first 2–3 paragraphs. Pattern: voice opener → **bold definition** → body.
- [ ] **Named frameworks** where they exist: **Bold Name** + 1–2 sentence definition.
- [ ] **Fact-density:** 2–3 real research citations woven into the prose (lead with the point, stat supports it) — for anchor/cluster posts especially.
- [ ] **NO FAQ section.** FAQ is out of the pipeline by default (~80–90% of posts). Kacey hand-adds one only on the rare post that earns it. If you want FAQ-style extractability, phrase one body H2 as a question with a direct answer under it — that's enough. See [[feedback_blog_qa_gate]].

**Two CTAs with natural lead-ins (A owns placement AND copy)**
- [ ] **Mid-post CTA** after a strong value section (e.g. after the main how-to / last recipe), and **end CTA** after the close.
- [ ] **Both CTA slots use the SAME freebie** (matched to the post on multi-freebie sites). Each CTA = an *italic, topic-specific lead-in line* + the site's form marker. **The Somatic Press app is NOT a blog CTA** — it's the tripwire on the freebie's thank-you page (see "App distribution" below). Blog CTAs are always freebies.
  - **PSL:** both CTA slots = **Kit Kickstart**, synced block `<!-- wp:block {"ref":3826} /-->` (posts to Kit). Avoid the Kickstart dupes (3662, 3661, 3658, 3216). The **Stain Remover Tool** is a standalone opt-in artifact (its own page, fed by Pinterest) — NOT embedded as a blog CTA, so Stage A does not place it. (Confirmed 2026-06-06: every live PSL post uses 3826; none embed the stain tool.)
  - **HSH** (4 freebies — custom HTML forms saved as synced blocks, each posting to its EMS; the SAME block ref goes in BOTH slots, like PSL. Match to content focus — see [[feedback_match_optin_to_content]]):
    | Freebie | ref (both slots) | Use when the post is about… |
    |---|---|---|
    | **Calm Down / WYCD** — top performer, default for regulation content | `2637` | calming, nervous-system regulation, can't-calm-down, overwhelm in the moment, vagus nerve, burnout *feelings* |
    | **Somatic Starter Kit** | `2016` | somatic exercises, body-based practice, movement/workout, morning routine |
    | **7-Day Guide to Lower Cortisol** | `3479` | specifically cortisol / stress hormones / burnout *physiology* |
    | **7-Day Somatic Gratitude Journal** | `4031` | gratitude, mindset, journaling, reflection, emotional release |
    Marker = `<!-- wp:block {"ref":ID} /-->`. When Calm Down and Cortisol both seem to fit, default to **Calm Down** unless the post is explicitly cortisol-framed. The block carries its own offer headline + "Check your inbox" success state, so the per-post italic lead-in sits *above* it. **Avoid the stale dupes:** MailerLite 3340, the 1278-char fragment 3264, leftover "Position 1/2" 3157/3158, and the 2xxx twin copies (2642=2637, 2015≈2016).
  - **HFC:** both slots = the single freebie **"Free 5-Minute Home Gym Setup Checklist"**, synced block `<!-- wp:block {"ref":1845} /-->` (posts to Kit). Note: current live HFC posts embed it only once — the 2-CTA standard applies going forward.

**App distribution (Somatic Press) — NOT in this skill.** The app CTA lives at the **tripwire layer**: immediately after a reader opts in for any freebie, the thank-you page offers the app ("now download the app"). Set once per freebie thank-you page and it covers every blog feeding that freebie. Pending the app landing/offer being ready. This belongs to the opt-in/thank-you build, not the blog draft. See [[project_somatic_press_app]], [[project_hsh_blog_cta_strategy]].
- Lead-in example (PSL): `<p><em>Want all three recipes on one page you can tape inside a cabinet? Our printable cleaning guide lays them out, room by room.</em></p>`

**Linking + voice**
- [ ] **2–3 internal links** to other posts on the same site, semantic anchor text (use the target post's keyphrase where natural), never "click here".
- [ ] Voice rules: **no em-dashes**; no 3+ consecutive sentences starting with the same word; no banned closers ("That's the whole thing", "You don't have to…" as a closer); first-person stories from the story bank; rotate closing style (Callback / Reframe / Simplifier).

---

## OUTPUT: the content package
Save to `.claude/data/blog-drafts/{slug}.md` with this exact shape so Stage B can consume it deterministically:

```markdown
---
site: psl
keyphrase: homemade carpet cleaner
seo_title: "Homemade Carpet Cleaner: 3 Natural Recipes That Lift Stains"   # <60 chars, contains keyphrase
meta_description: "..."                                                     # 120–155 chars, contains keyphrase
slug: homemade-carpet-cleaner            # NEW posts: keyphrase hyphenated, same word order. REWRITES: keep existing slug.
categories: ["Cleaning"]
tags: ["carpet cleaner", "natural cleaning"]   # MAX 2
post_id:                                  # blank for new; fill for rewrites
---

<!-- wp:paragraph -->
<p>...full Gutenberg block HTML, including both CTA markers in place...</p>
<!-- /wp:paragraph -->
...
```

Then hand off: "Stage A complete — package at `data/blog-drafts/{slug}.md`. Run Stage B to publish." (Kacey can review/rewrite the intro on this file first if she prefers Option 2; default is she does the voice pass in WordPress after B.)

## DO NOT
- Do not open WordPress, set Rank Math, upload images, or pick images. Those are B and the human image step.
- Do not write an FAQ. Do not invent stats, form IDs, or internal-link targets that don't exist.
