---
name: feedback-blog-qa-gate
description: "Blog creation leaks deterministic checklist items; run the QA gate skill to verify, and the SEO focus keyword must match the content phrase not the slug order"
metadata:
  type: feedback
---

> **Note:** Sanitized copy of a real production memory. Internal session IDs removed.

Monolithic blog creation (one agent doing draft + WordPress + Rank Math + CTAs + GEO + images in one pass) **satisfices**: it nails the prose and silently drops low-salience deterministic items (Rank Math fields, 2nd CTA, schema, GEO definition). The draft looks done, so the task ends with no verification.

**Why:** too many unlike jobs in one pass + no checkable definition-of-done. Splitting into more agents only fixes half — the real fix is a verification gate.

**How to apply:**
- Run the blog-qa-gate skill as the LAST stage of every blog flow. It reads the saved draft back and asserts every deterministic criterion, deferring image-dependent checks to the human image step.
- **The #1 leak:** the Rank Math focus keyword gets set to the SLUG's word order (e.g. `carpet cleaner homemade`) instead of the phrase actually used in the title/body (`homemade carpet cleaner`). Rank Math matches the phrase literally, so a wrong-order keyword tanks the score even though "a keyword is set." Validated on a real post (2026-06-06): fixing the order alone took the score 29 → 71; +slug +density → 78 (ceiling until images).
- **Editor fragility:** never call `rankMathEditor.refresh(...)` — it crashes the Gutenberg editor. Set the focus keyword via the UI field and Save draft. Read-only `wp.data.select('rank-math')` and DOM `seo-check-*` reads are safe.
- Content-level fixes (CTA count, citeable definition, density, internal links, draft slug) go via REST `content.raw` PUT; re-fetch to confirm persistence.
- Target skill architecture: A=Draft (generative) → B=Publish (deterministic) → C=QA Gate (verification).
- **FAQ sections are OUT of the automated pipeline (decided 2026-06-06).** Google removed FAQ rich results for most sites in Aug 2023, and generic AI-written FAQs read as low-value filler. Default = no FAQ. The QA gate treats absence of FAQ as PASS, never a gap. Keep the higher-value, human-feeling GEO instead: citeable definition, named frameworks, real stats with citations.
