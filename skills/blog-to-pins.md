> **Note:** Sanitized copy of a production skill file from my Claude Code workspace. Paths, credentials, and internal IDs are genericized; everything else is exactly as it runs in production.

# Skill: Blog to Pins (End-to-End Pipeline)

## Trigger
User provides a blog URL (or post ID) and asks for a full pin batch — overlays, titles, descriptions, board assignments, ready to render and schedule. Examples: "blog to pins for [URL]", "generate the pin batch for [URL]", "/blog-to-pins [URL]".

---

## Modes — Express vs Standard

The skill has two execution modes that trade attention for safety. Default is **Standard**. User picks per run.

### How the user signals mode
- **Express:** trigger contains `--express`, `express mode`, or "run it on express" / "express it" anywhere in the request. Also infer Express if user says "I'm not at my desk much today" or similar attention-constrained context.
- **Standard:** any other invocation. When ambiguous, ask: *"Run this Express or Standard?"* with a one-line description of each.

### Express mode (1 attended moment + trim window)
1. **Inputs** — user drops URL + first-pin PT date/time + render path (Canva link OR "Pin Press") in one message. If anything is missing, ask once for the gap. Then go.
2. **Run autonomously through Phases 1–7:** ingest, auto-pull annotated interests, plan, overlays, titles, descriptions, boards, Canva merge + bulk text swap (or Pin Press render). No mid-run approvals.
3. **Hand off the Canva (or Pin Press) link + the metadata document** for the user to review during trim. Format the metadata so it's easy to scan side-by-side while trimming: per-pin row with overlay + title + description + board.
4. **The trim IS the review.** While the user is in Canva trimming visual keepers, they're also reading the titles/descriptions/boards. If something needs editing, they flag it at "schedule" time. If they just say "approved" or "schedule it" after trim, that's the green light to execute Phases 8–9.
5. **Schedule trigger** — user says "approved" / "schedule it" / similar → I execute Phases 8 (schedule) and 9 (archive + tracker).

The point: Express mode never makes the user wait on Claude. The only "Claude is waiting on user" moment is at the very end after their natural design pass in Canva. Everything between input and schedule trigger runs without their attention.

If the user spots issues during trim, they can flag them ("Pin 3 title needs to drop the dollar sign") and I patch the affected fields before scheduling. No need for a pre-trim staged batch document.

### Standard mode (4 attended moments)
1. **Inputs** — same as Express.
2. **Phase 2 plan check** — I deliver the pin set plan (supporting kw + big idea + roach scene per pin) for sanity-check before burning cycles on full content generation. User approves or flags angle issues.
3. **Phase 6 staged batch approval** — full batch document.
4. **Schedule trigger** — same as Express.

The Phase 2 plan check is the difference. It's a 30-second read that catches misread blog angles before I write 8 overlays + titles + descriptions in the wrong direction.

### Verbose mode (legacy, do not use unless requested)
Every phase approved separately (plan, overlays, titles, descriptions, render path, schedule). 7+ attended moments. Only run when the user explicitly says "verbose mode" or "approve every step."

### What both modes share
- **Canva curation and Canva trim are not approvals** — they're design work the user does at their own pace. Express and Standard both wait on the trim, but neither holds the user to a "Claude is staring at you" moment. The user can trim hours later.
- **Annotated interests pull (Phase 1.5)** is automatic in both modes if the user didn't paste them upfront. The auto-pulled list is shown for sign-off as part of Phase 6 in Express, or as part of Phase 2 in Standard.

### Default behavior
If the user doesn't specify and the context doesn't make it obvious, **default to Standard** and tell them: *"Running Standard mode (one sanity-check before content gen, then one approval before render). Say 'express' next time to skip the plan check."*

## What this skill does
Orchestrates content generation across all four pin layers (overlay → title → description → board) for one blog URL, then hands off to a rendering path (Pin Press or Canva MCP) and to the cloud scheduler. The skill itself does NOT render images and does NOT call the scheduler — those are explicit hand-offs to existing skills, with a user approval gate between content generation and rendering.

## What this skill does NOT do
- Does NOT replace [pinterest-rules-current.md](../data/pinterest-rules-current.md) — it executes those rules.
- Does NOT pick templates or generate images (Pin Press / Canva MCP own that).
- Does NOT auto-schedule (user approves the staged plan first).
- Does NOT do keyword research from scratch — assumes a Pinclicks pull is available or asks the user to provide annotated interests.

---

## Inputs required before starting

| Input | Source | Required? |
|---|---|---|
| Blog URL | User | Yes |
| Main keyword | Blog post (Rank Math/Yoast meta) or user | Yes |
| Annotated interests (5–10 supporting keywords) | Pinclicks Top Pins for the main keyword | Yes — auto-pull in Phase 1.5 if not provided |
| Account (HSH / PSL / OSC) | Inferred from domain | Auto |
| Rendering path | User picks: Pin Press OR Canva MCP | Ask at Phase 6 |

If the user has not provided annotated interests, auto-pull them in Phase 1.5. Do NOT invent supporting keywords — they must come from Pinclicks for the cluster signal to be real.

---

## Phase 1: Ingest

1. **Fetch the blog post.**
   - Live URL → WebFetch.
   - Local draft file (`.claude/data/blog-*-draft.md`) → Read.
2. **Pull main keyword** from Rank Math/Yoast meta if available, otherwise ask the user.
3. **Detect account from domain:**
   - `higherselfhub.com` → HSH → boards file `.claude/data/hsh-boards.md`, winning formulas: HSH section of pinterest-rules-current.md
   - `purelysimpleliving.com` → PSL → `.claude/data/psl-boards.md`
   - `organicskinclub.com` → OSC → `.claude/data/osc-boards.md`
   - Other → ask user.
4. **Read** [pinterest-rules-current.md](../data/pinterest-rules-current.md) and the matching boards file. Both are required context. Do not proceed without them.
5. **Confirm annotated interests with the user.** If the user already pasted them, show the list back for sign-off and skip to Phase 2. If missing, run Phase 1.5.

---

## Phase 1.5: Auto-pull Annotated Interests from Pinclicks

Run this only when the user has not provided annotated interests. Skip if they pasted a list in Phase 1.

**Reference rule:** Annotated Interests live in **Top Pins** (left sidebar), NOT Keyword Explorer. Sort by occurrence for highest-signal keywords. (CLAUDE.md Critical Rule #13.)

### Steps (Chrome MCP)

1. **Tell the user** you're pulling annotated interests for `[main keyword]`. They should have Pinclicks open and logged in. If not, ask them to log in first — Pinclicks has no API; this is browser-driven.
2. **Open Pinclicks** at `https://app.pinclicks.com` via Chrome MCP. Verify session is authenticated (look for the dashboard, not the login screen).
3. **Navigate to Top Pins** (left sidebar). Do not use Keyword Explorer — annotated interests do not export from there.
4. **Search the main keyword** in Top Pins.
5. **Open Annotated Interests view** for the result set.
6. **Sort by occurrence** (descending). The highest-occurrence interests are the strongest cluster signals.
7. **Extract the top 10 interest phrases** by reading the page DOM. Capture the phrase + its occurrence count.
8. **Filter the list:**
   - Drop interests that don't fit the blog's actual angle (e.g., if the blog is about "morning routines for moms" and Pinclicks returns "morning routines for college students," drop it).
   - Drop blocked Pinterest terms (stress, anxiety, depression, panic, trauma, ptsd, anxious, stressed, depressed).
   - Drop near-duplicates of the main keyword itself.
   - Aim for 5–10 distinct supporting keywords after filtering.
9. **Show the filtered list to the user with occurrence counts.** Format:
   ```
   Annotated interests for [main keyword] (top 10, sorted by occurrence):
   1. [phrase] — [N occurrences]
   2. ...
   ```
   Ask: "Approve this list, or want to swap any?"
10. **Lock the approved list** and pass to Phase 2.

### If Pinclicks is unreachable

If Chrome MCP can't connect, the dashboard isn't loading, or the user isn't logged in:
- Do NOT fall back to inventing supporting keywords.
- Pause the skill and ask the user to either (a) log in / fix the Pinclicks session, or (b) paste the annotated interests manually from a previous Pinclicks export.

The cluster signal only works when keywords come from real Pinterest search data. Hallucinated supporting keywords would silently degrade the entire pin set.

### Caching for re-runs

Save the approved list to `.claude/data/annotated-interests/[main-keyword-slug]-[YYYY-MM].md` so future blogs in the same cluster can reuse it without re-pulling. If a cached file < 30 days old exists for the main keyword, offer to use it instead of re-pulling.

---

## Phase 2: Pin Set Plan

Build a planning table BEFORE writing any overlays. This is the strategic step that prevents narrow, one-dimensional pin sets.

| Pin # | Supporting keyword | Big idea from blog | Roach scene (who + when) |
|---|---|---|---|
| 1 | [from annotated interests] | [distinct H2 or section] | [specific person + specific moment] |
| ... | ... | ... | ... |

Rules for the plan:
- **One supporting keyword per pin.** Distribute the 5–10 across the set.
- **One big idea per pin.** Pull from distinct H2s or section angles. No two pins should make the same point.
- **Roach scene per pin.** Pull from [pin-roach-angles.md](pin-roach-angles.md) Step 3 — name a specific person in a specific moment, not a generic state. "Mom on the school run with a clenched jaw" beats "stressed mom."

If two rows have the same big idea or near-identical scenes, drop one and add a fresh angle. Cannibalizing pins waste the 72h cadence slot.

**Output:** confirm the plan with the user before writing overlays. Cheap to fix here, expensive to fix after rendering.

---

## Phase 3: Overlays (Layer 1)

Apply Layer 1 rules from pinterest-rules-current.md verbatim. Recap:

- **Formula:** Number + Buzzword + Keyword + Qualifier — minimum 3 of 4 elements.
- **Keyword non-negotiable** — main keyword OR a close natural variation must be in every overlay.
- **Title Case.**
- **No blocked terms** (stress, anxiety, depression, panic, trauma, ptsd, disorder, mental illness, anxious, stressed, depressed).
- **Truth test per claim** — every number must be backed by the post.
- **Account-specific formulas override defaults:**
  - HSH → scene qualifier is #1, "without X" qualifier active, budget qualifier Maren-coded, "already" intensifier, declarative for belief shifts, self-care hyphenated.
  - PSL → "Best" buzzword dominant, surface/material qualifier, ingredient-count or budget qualifier, DIY + parenthetical pattern.
  - OSC → universal Layer 1–5 rules, voice per `resources/osc-voice-guide.md`, no winning-formula data yet.

**4-layer test before shipping each overlay:**
1. Could this be made more seasonal?
2. Could this be more keyword-rich?
3. Could this be reframed as how-to?
4. Could this be generalized just enough to widen the audience without losing specificity?
Run the test, accept or reject the rewrite, move on.

**Output format (flat lines, no code blocks — see [feedback_pin_output_format.md]):**
```
Pin 1 — [supporting keyword]
Overlay: [Title Case overlay text]
---
Pin 2 — [supporting keyword]
Overlay: [Title Case overlay text]
---
```

---

## Phase 4: Pin Titles (Layer 2 — 3-Layer Stack)

Format: `[Curiosity Hook With NEW Info] | [Keyword-Rich Descriptor]`

Per Layer 2 rules:
- **Pre-pipe must say something NEW** the overlay did not. Echo test before shipping.
- **Format inversion** — overlay number → title how-to/why; overlay how-to → title number-based reveal.
- **Post-pipe = main keyword + 1–2 supporting phrases.** Board exact-match keyword plugs in here if not already present in overlay.
- **Title Case both sides of the pipe.**
- **Length:** aim ~85–90 chars, hard cap 100. The schedule script enforces this — over-length titles will fail at submit time.
- **No repeating overlay verbatim** in either half.

For each pin: write the title, run the echo test, run the length check.

---

## Phase 5: Descriptions (Layer 3) + Board Assignment (Layer 4)

### Description (one block, not two chunks)
- **Length:** 200–500 chars total, single block (no "chunk 1 / chunk 2" splits — user copy-pastes directly).
- **Sentence 1:** main keyword woven in naturally.
- **Body:** the supporting keyword for this pin appears once + 3–5 linguistically adjacent terms sprinkled.
- **No URLs.** Pinterest auto-appends UTM params.
- **No hashtags.**
- **No blocked terms.**
- **Brand voice** — HSH warm/permission-giving, PSL practical/proof-from-a-real-home, OSC confessional/Luci's-Morsels.
- **Echo test** — if it reads like a rearranged overlay+title, rewrite.

### Board (from verified boards file ONLY)
- Read the account's boards file. Pick the board whose existing pins best correlate with this pin's topic + angle.
- **Same URL to same board is OK if the angles differ.** Distinct overlay + distinct title + distinct supporting keyword = distinct idea. (See `feedback_same_url_same_board_ok`.)
- **Board exact-match keyword must appear** somewhere across overlay + title + description. Verify per pin.
- **Never invent a board.** If no good fit exists, flag it to the user as a board-creation recommendation with proposed name + slug + rationale. Do not assign to a hallucinated board.

---

## Phase 6: Approval Gate — STAGE FOR USER REVIEW

Before any rendering or scheduling, deliver the full staged batch in this format:

```
## Pin Batch — [Blog title] — [N pins]
URL: [blog URL]
Account: [HSH/PSL/OSC]
Main keyword: [keyword]

Pin 1
- Supporting keyword: ...
- Overlay: ...
- Title: ... | ...
- Description: ...
- Board: ... (exact-match keyword: ✓)
---
Pin 2
...
```

Then ask the user:
1. Approve the batch as-is, or flag edits.
2. **Pick the rendering path:**
   - **Pin Press** — for templated rendering across the 20 production templates. Best when overlays are short and template fit is good. Hands off to [pin-generator-app.md](pin-generator-app.md).
   - **Canva MCP** — for user-curated Canva templates. Best when overlays need custom typography or the templates are bespoke. Hands off to [canva-pin-creation.md](canva-pin-creation.md).
3. Confirm scheduling parameters: account, first-pin PT time, 72h cadence (default).

Do NOT proceed to Phase 7 without explicit approval.

---

## Phase 7: Hand-off to Renderer

### If Pin Press path
1. User curates 8–13 photos into a folder.
2. Read the boards file + photos folder.
3. Use Pin Press to render the 5–10 approved overlays. Submit in batches of 5 with `skipRender: true` on all but last (per pin-generator-app.md).
4. User selects keepers from grid, downloads ZIP.
5. Rename PNGs to keyword-led filenames matching each approved pin row.

### If Canva MCP path
1. User shares the Canva link with curated templates.
2. Use Canva MCP to duplicate templates × text sets (per canva-pin-creation.md).
3. User trims keepers in Canva.
4. Export PNGs with keyword-named filenames matching the approved pin rows.

Either path produces a folder of named PNGs + the staged metadata table from Phase 6.

---

## Phase 8: Schedule via Cloud Scheduler

Reference template: `pin-generator/schedule-cloud-example-exact.mjs`

1. Copy the template to `pin-generator/schedule-cloud-[account]-[topic].mjs`.
2. Fill in:
   - `IMAGE_DIR` → folder of named PNGs from Phase 7.
   - `LINK` → the blog URL (no UTM params — Pinterest appends).
   - `START_PT` → first-pin time as `new Date(Y, M-1, D, H, M, 0)` (local PT).
   - `HOURS_BETWEEN = 72`.
   - `pins[]` → one entry per file with `pinTitle`, `pinDescription`, `boardAssignment`.
   - `account` field per pin → `'hsh' | 'psl' | 'osc'`.
3. Sanity checks (the template enforces):
   - Title length ≤ 100.
   - Image file exists at path.
   - PNG → JPEG conversion via sharp before send.
4. Run: `cd pin-generator && node schedule-cloud-[account]-[topic].mjs`
5. Confirm response shows the full PT schedule (one line per pin) and report it back to the user.

**Mode is `exact`** — first pin lands at the exact PT time specified, subsequent pins drip at 72h intervals from there. Do not use `mode: 'window'` (UTC default lands pins at 1 AM PT — known timezone bug, see `project_vercel_scheduler_timezone_bug`).

---

## Phase 8.5: Close the loop — write back to the Notion Blog List (REQUIRED)

The Notion **Blog List** database (per brand) is the source of truth for pin/repin readiness — the [pin-batch-foreman.md](pin-batch-foreman.md) routine reads its `Status` formula to build the weekly slate. After a batch is scheduled, you MUST update that blog's row so its `Status` flips to 🔵 Pinning and it stops re-surfacing next Monday. **Skipping this is the #1 way the foreman recommends a blog you already pinned.**

**Blog List data source IDs** (the Notion MCP connector):
| Account | Data source ID |
|---|---|
| HSH | `<redacted-internal-id>` |
| PSL | `<redacted-internal-id>` |
| HFC | `<redacted-internal-id>` |

### Steps
1. **Find the blog's row** in the account's Blog List by matching the `url` property to the blog URL (normalize: lowercase, strip trailing slash). Query/search the data source.
2. **If the row exists** → update it (`notion-update-page`, command `update_properties`). **Validated call shape (2026-06-09):**
   ```
   properties: {
     "date:Last Batch Start:start": "YYYY-MM-DD",   // first-pin PT date
     "date:Last Batch Start:is_datetime": 0,
     "Pins in Batch": N
   }
   ```
   Setting `Last Batch Start` recomputes `Next Available` and flips `Status` 🟡/🟢 → 🔵 Pinning. (Round-trip confirmed working on a real HFC row.)
   - `Pins in Batch` = N (number of pins in this batch).
   - If `Supporting Keywords` was empty and you generated a fresh cluster, write it back (comma-separated) so future batches reuse it.
   - Leave `Board`, `Main Keywork`, `Cadence (in days)` alone if already set.
3. **If NO row exists** (a brand-new "new blog of the week" not yet tracked) → create one (`notion-create-pages` into the data source) with: `Blog Title`, `url`, `Main Keywork`, `Supporting Keywords` (the cluster used), `Board` (the boards assigned), `Pins in Batch` = N, `Cadence (in days)` = 3 (default), `date:Last Batch Start:start` = first-pin PT date. This enrolls the new post into the tracking system.
4. **Confirm** the write: re-read the row and verify `Status` now shows 🔵 Pinning (or `Last Batch Start` is set).

Property-name reminders (exact): `Main Keywork` (yes, that typo is the real name), `Supporting Keywords`, `Pins in Batch`, `Cadence (in days)`, date is the expanded `date:Last Batch Start:start`.

---

## Phase 9: Log + Hand-off

1. **Save the staged batch** to `.claude/data/pin-batches/[YYYY-MM-DD]-[account]-[slug].md`. Include: blog URL, main keyword, annotated interests used, render path, full per-pin table (overlay, title, description, board, scheduled PT time), schedule script path, any board-creation flags.
2. **(Legacy, optional)** Append a row to the manual [pin-schedule-tracker.md](../data/pin-schedule-tracker.md). The Notion Blog List (Phase 8.5) is now canonical — this markdown tracker is a secondary human-readable log, not the system of record. Only maintain it if Kacey still references it. Row format:
   ```
   | [account] | [slug] | [short title] | [main keyword] | [first pin PT] | 72 | [N pins] | [last pin PT] | Active | [Pin Press / Canva] | [link to batch file] |
   ```
   Compute Last Pin Date as `start_date + (N - 1) × 72 hours` in PT.
3. **Update master post tracker** if applicable (`.claude/data/master-post-tracker.md`).
4. **Report to user:**
   - N pins scheduled
   - First pin PT time
   - Last pin PT time
   - Boards used
   - Any board-creation recommendations flagged
   - Tracker row added (one-line confirmation)

### When the batch finishes (manual or on-request)
When the user says "mark [slug] complete" or you notice during a tracker audit that a row's Last Pin Date is in the past:
- Flip Status from `Active` → `Complete`.
- If Last Pin Date is more than 45 days ago, flip to `Refresh Due` instead.

### Answering "what should I pin next?"
Read the tracker. Sort by:
1. `Refresh Due` rows, oldest Last Pin Date first (highest priority — content has gone cold).
2. `Complete` rows with no follow-up batch (next-priority — eligible after 45 days, but not yet stale).
3. Blogs with NO row in the tracker (never been pinned via this pipeline).
Surface top 3–5 candidates with the reason each made the list.

---

## Critical references (read these in-session, not from memory)

- [pinterest-rules-current.md](../data/pinterest-rules-current.md) — primary rule source, all 5 layers
- [pin-roach-angles.md](pin-roach-angles.md) — Phase 2 scene work
- [pin-generator-app.md](pin-generator-app.md) — Pin Press hand-off
- [canva-pin-creation.md](canva-pin-creation.md) — Canva MCP hand-off
- `.claude/data/hsh-boards.md` / `psl-boards.md` / `osc-boards.md` — verified board lists
- `pin-generator/schedule-cloud-example-exact.mjs` — scheduler template

## Feedback memories that constrain this skill

- `feedback_pin_overlay_truth_always` — read the post before writing overlays, no fabrication
- `feedback_pin_overlay_3layer` + `feedback_pin_overlay_dialed` — formula discipline
- `feedback_pin_title_3layer_stack` + `feedback_pin_title_mobile_ux` — title differs from overlay
- `feedback_pin_title_length` — aim 85–90, cap 100
- `feedback_pin_description_single_block` — never split into chunks
- `feedback_no_urls_pin_descriptions` + `reference_pinterest_auto_utm` — Pinterest handles UTM
- `feedback_same_url_same_board_ok` — Layer 4 update
- `feedback_pin_output_format` — flat lines, no code blocks
- `project_vercel_scheduler_timezone_bug` — use `mode: 'exact'`, not window

## Approval discipline

This skill has **two hard approval gates**:
1. **End of Phase 2** — pin set plan must be approved before writing overlays.
2. **End of Phase 6** — full staged batch must be approved before rendering.

If the user wants to skip a gate, do it explicitly. Default behavior is to stop and ask. The cost of regenerating overlays is minutes; the cost of regenerating after rendering + scheduling is hours.
