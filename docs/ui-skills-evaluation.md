# UI Skills Evaluation — UI UX Pro Max vs Interface Design vs Vercel Guidelines

Automated evaluation against the installed stack (impeccable / design-taste-frontend / popular-web-designs / design-md / webapp-testing) on your standards: efficient, precise, concise, usable, improvement, accurate, non-contaminating, non-muddied, non-conflicting. No API/MCP introduced; candidates ran offline (Pro Max search.py is stdlib-only). Token estimate chars/4. **Nothing installed — awaiting your decision.**

## What the article got right/wrong

- Right: skills beat raw prompting for taste; overlap is the main failure mode (his own closing warning matches your single-owner routing).
- Inflated: star counts are real (UI UX Pro Max 160k, Taste 126k) but repo-star popularity ≠ fit for *your* owners; his stack of 9 would collide badly here (you already own 5 of 9 concepts).
- His test (same 3 pages per skill, kept winners) is a reasonable smoke test but measures first-impression taste, not token cost, trigger muddiness, or hallucination rate — which is what this evaluation adds.

## Task results

### T1 — Greenfield design system ("meditation wellness app": style, palette hex, typography, spacing, avoid-list)

- UI UX Pro Max (`search.py --design-system`): 4/5 elements, 1,626 tokens, 0.1s, rc=0. Checks: {'style named': True, 'palette hex present': True, 'typography/fonts': True, 'spacing scale': False, 'avoid/anti-patterns': True}
- Installed baseline (grep design-taste + popular-web-designs assets): 1/5 elements, 4,900 tokens. meditation hits: design-taste=2 popular=0

### T2 — Pre-ship audit recall (8 planted violations in fixture HTML)

| Source | Detected | Corpus ~tokens |
|---|---|---|
| guidelines | 7/8 | 2,003 |
| impeccable | 5/8 | 6,307 |
| ui-ux-pro-max | 6/8 | 11,349 |
| interface-design | 7/8 | 7,326 |

### T3 — Cross-session design memory (Interface Design template fields)

- interface-design system-template fields found: ['spacing', 'color', 'radius', 'typography', 'button', 'pattern', 'decision', 'direction', 'token'] (reload cost ~318 tokens). Covers the article's claimed fields (spacing/colors/radius/typography/patterns/decisions).

### T4 — Trigger muddiness (avg matching skills per prompt; lower is cleaner)

- Baseline owners only: 0.2 · +ui-ux-pro-max: 0.2 · +interface-design: 0.2 · +web-design-guidelines: 0.4

### T5/T6 — Accuracy spot-checks & contamination

- Pro Max top palette contrast (first two hexes): 5.7 (≥4.5 = WCAG AA for normal text). Hex count in output: 16.
- Vercel guidelines SHA-256 pin matches bundled file: True (deterministic, no runtime fetch).
- Contamination scan (abs-home paths / network calls): {'ui-ux-pro-max': {'abs_home': 0, 'network': 37, 'mcp': 0, 'api_key_mentions': 2}, 'interface-design': {'abs_home': 0, 'network': 0, 'mcp': 0, 'api_key_mentions': 0}, 'web-design-guidelines': {'abs_home': 0, 'network': 0, 'mcp': 0, 'api_key_mentions': 0}}

## Scores (% per dimension)

| Dimension | UI UX Pro Max | Interface Design | Web Design Guidelines |
|---|---|---|---|
| Efficient | 57% | 51% | 87% |
| Accurate | 78% | 94% | 88% |
| Precise | 100% | 100% | 100% |
| Concise | 0% | 0% | 92% |
| Usable | 70% | 85% | 95% |
| Improvement vs baseline | -25% | -6% | 12% |
| Clean | 0% | 100% | 100% |
| Non muddied | 100% | 100% | 100% |
| Non conflicting | 45% | 70% | 80% |
| Overall | 56% | 75% | 93% |

## Verdicts

- **UI UX Pro Max — CONDITIONAL ADAPT (evaluate install cost first):** the only candidate with a capability you lack (industry-keyed palette/font DB + reasoning engine, fully offline stdlib search). Costs: broad triggers (muddiness), ships sibling skills (ui-styling/design/design-system/brand/slides/banner-design — install *main skill only*, strip `.mcp.json`), 3.2 MB data dir. See scores above.
- **Interface Design — OPTIONAL ADAPT:** scoped to product UIs (dashboards/admin), has an internal Not-for (marketing pages), tiny repo. Value is cross-session consistency via system.md; overlaps design-md + impeccable init, so adopt only if design drift between sessions is a real pain.
- **Web Design Guidelines — ADAPT AS CHECKLIST (cheap):** vendored & SHA-pinned (no runtime fetch), 51-line skill + ~2k-token rule file. Best used as a pre-ship checklist reference under impeccable audit rather than a standalone trigger. License: repo shows none detected — summarize principles in own words if adopted.
- **No candidate replaces impeccable, design-taste-frontend, or webapp-testing** — the article’s other picks are already owned here in equal/better-scoped form.

*Method: same-task benchmarks (greenfield design-system generation, planted-violation audit recall, template-field coverage, trigger-overlap over 10 prompts, palette contrast + SHA verification, contamination greps). Baseline = installed owners simulated via targeted grep/read of their assets. Full raw data: `/tmp/opencode/ui-eval.json` (ephemeral) — this file is the durable record.*
