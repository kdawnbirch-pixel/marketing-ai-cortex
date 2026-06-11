# Marketing AI Cortex

The AI operating layer behind a four-brand content business, run by one person and a fleet of Claude Code agents.

This is not a prompt collection. It is working infrastructure: a versioned library of skills, context files, persistent memory, and agents that lets AI execute on-brand marketing work across four distinct brands without re-briefing, with verification gates that make "done" checkable instead of vibes-based.

Everything here is a sanitized copy of production files I use daily. Credentials, customer data, webhook hashes, and internal IDs are stripped or genericized. The architecture, the rules, and the lessons are real.

## What it runs

Four DTC content brands (somatic wellness, natural cleaning, organic skincare, women's fitness), each with its own voice, audience, freebie funnel, and Pinterest acquisition engine. The cortex handles keyword research, blog drafting, SEO optimization, pin generation, scheduling, email sequences, and weekly analytics reporting. The human handles judgment, taste, photography, and final voice passes.

Selected aggregate results: 5.42% sales page conversion rate, 39.81% lead magnet opt-in rate, 50% email open / 34% click-through (about 2x the wellness benchmark), $0.10 CAC on paid Pinterest, #1 organic keyword rankings, one brand's organic cohort grown from 0 to 3.02k clicks in 90 days.

## Architecture

```
CLAUDE.md (master index)        what exists, when to use it, critical rules
├── skills/                     repeatable workflows with definitions-of-done
├── resources/                  brand voice guides, customer avatars, frameworks
├── data/                       session outputs, content records, trackers
├── memory/                     persistent cross-session lessons (one fact per file)
└── agents/                     scheduled automations (cron + Node scripts)
```

Five layers, each doing one job:

1. **The index** routes. Every session starts from a master file that says what skills exist, when each applies, and the non-negotiable rules learned from past failures.
2. **Skills** are workflows written so an agent can execute them cold: trigger conditions, required inputs, step-by-step process, definition-of-done, and explicit DO NOT lists.
3. **Resources** carry the brand: voice guides, ideal customer profiles, copywriting frameworks. Skills reference them so output stays on-brand without re-explaining the brand every session.
4. **Memory** persists lessons. Every correction, confirmed approach, and hard-won debugging discovery becomes a file with a why and a how-to-apply. Skills link to memories; memories constrain skills.
5. **Agents** run without me. Cron-scheduled scripts collect data and stage work; AI routines analyze it and propose the week's priorities.

## Design principles (the part worth stealing)

### Separate generative, deterministic, and verification work

The flagship example is the blog pipeline, split into three skills after a monolithic version kept silently dropping requirements:

- **[Stage A: Draft](skills/blog-draft.md)** is generative. Words and judgment. Every content requirement is in its definition-of-done, not in bottom-of-file reminders that get satisficed away.
- **[Stage B: Publish](skills/blog-publish-rankmath.md)** is deterministic. Fixed transforms only: create the post, set the SEO fields. It writes no prose. If something reads wrong, that is an A problem, send it back.
- **[Stage C: QA Gate](skills/blog-qa-gate.md)** is verification. It reads the saved post back and asserts every deterministic criterion as PASS / FAIL / HUMAN-DEFERRED. Nothing in it is generative. It cannot fake done.

The insight: one agent pass juggling eight unlike jobs nails the prose and silently drops the low-salience deterministic items. The fix is not better prompting. The fix is an architecture where the verification stage is a different pass with no incentive to declare victory.

### Encode failures as rules at the point of use

When something breaks, the lesson gets written into the skill that will hit it next, not into a postmortem nobody reads. Examples in these files: the SEO plugin's editor-crashing refresh call, the focus-keyword word-order leak that tanked a score from 71 to 29, the timezone bug that landed scheduled pins at 1 AM. Each one is a rule with the incident date attached.

### Put approval gates where regeneration cost jumps

The [pin pipeline orchestrator](skills/blog-to-pins.md) has exactly two hard gates: after the plan (regenerating a plan costs seconds), and after the full staged batch (regenerating after rendering and scheduling costs hours). Everything between gates runs autonomously. Gates exist where the cost curve bends, not at every step.

### Honest hand-offs beat fake completeness

The QA gate reports "agent-complete, pending human images" as a distinct clean state. Items only a human can judge (does the intro read human? are the photos right?) are HUMAN-DEFERRED, reported and never faked. The system is designed around what AI should not own.

### Don't promote anecdotes to rules

One viral pin is a confluence of variables, not a pattern. The [memory system](memory/) includes the discipline rules themselves: single outliers get enjoyed and noted as candidate patterns, never codified or cited as benchmarks until repeated. See [the memory example](memory/examples/immediate-winners-are-confluences.md).

## What's in this repo

| Path | What it shows |
|---|---|
| [skills/blog-draft.md](skills/blog-draft.md) | Generative stage with a checkable definition-of-done |
| [skills/blog-publish-rankmath.md](skills/blog-publish-rankmath.md) | Deterministic stage, including encoded failure rules |
| [skills/blog-qa-gate.md](skills/blog-qa-gate.md) | Verification gate with PASS/FAIL/HUMAN-DEFERRED reporting |
| [skills/blog-to-pins.md](skills/blog-to-pins.md) | Multi-phase orchestrator: Express/Standard modes, approval gates, hand-offs to renderers and a cloud scheduler, write-back to a Notion tracker |
| [skills/pin-roach-angles.md](skills/pin-roach-angles.md) | A creative framework made executable: problem-specific pin angles with a 5-step process and failure modes |
| [agents/weekly-report.mjs](agents/weekly-report.mjs) | Monday reporting agent: pulls Pinterest API, GA4, and CRM data into one structured JSON for AI analysis. Credentials externalized; includes a data-quality caveat system |
| [memory/](memory/) | The persistent memory layer: format, linking, and two real examples |

## What's deliberately not here

Credentials, API keys, webhook endpoints, customer data, full keyword strategies, brand playbooks, and the other ~25 production skills. This repo shows the architecture; the moat stays home.

## Related work

- **Your Pin Hub** ([yourpinhub.com](https://yourpinhub.com)) — a SolidJS + TypeScript app that renders Pinterest pins at batch scale and schedules them through the approved Pinterest Marketing API. Private repo; happy to demo live.
- **Somatic Press** ([app.somaticpress.com](https://app.somaticpress.com)) — a subscription PWA (SolidStart, Supabase, Stripe) built end to end, with live payments. Private repo.

## About

I'm Kacey Birch: builder-operator, FIDM-trained designer, Copy Hackers certified conversion copywriter, and AI-native before it was table stakes. I run the whole growth loop across my brands, and this is the system that makes that possible for one person.

[LinkedIn](https://www.linkedin.com/in/kacey-birch/) · kdawnbirch@gmail.com
