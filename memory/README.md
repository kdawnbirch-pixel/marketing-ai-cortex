# The Memory Layer

Persistent, file-based memory that survives across AI sessions. One fact per file, with frontmatter, indexed by a single `MEMORY.md` file that loads into context each session.

## Format

```markdown
---
name: short-kebab-case-slug
description: one-line summary used to decide relevance during recall
metadata:
  type: user | feedback | project | reference
---

The fact. For feedback and project memories, followed by:
**Why:** the reason this rule exists (usually an incident).
**How to apply:** concrete instructions for the next session that hits this situation.
Related memories linked as [[other-memory-name]].
```

## The four types

- **user** — who the operator is: role, expertise, preferences
- **feedback** — corrections and confirmed approaches, always with the why
- **project** — ongoing work, goals, and constraints not derivable from the files
- **reference** — pointers to external resources, accounts, and IDs

## Rules that make it work

1. **One fact per file.** Composite memories rot; atomic ones stay correctable.
2. **Every feedback memory carries its incident.** "Don't call `rankMathEditor.refresh`" is a rule; "it crashed the editor on 2026-06-06" is why the rule survives skepticism.
3. **Skills link to memories, memories constrain skills.** A skill says "see [[feedback-blog-qa-gate]]" at the exact step where the lesson applies.
4. **Convert relative dates to absolute** at write time. "Last week" is useless in three months.
5. **Update or delete, never duplicate.** Before saving, check whether an existing memory covers it.
6. **The index is one line per memory.** Detail lives in the files; the index just routes.

## Examples in this repo

- [the-qa-gate-lesson.md](examples/the-qa-gate-lesson.md) — a feedback memory born from a real production leak, which then drove an architecture change (the 3-stage blog pipeline)
- [immediate-winners-are-confluences.md](examples/immediate-winners-are-confluences.md) — an analytical-discipline memory: the system encodes not just workflows but epistemics, like refusing to promote single outliers to patterns
