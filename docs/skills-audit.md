# Skills Audit — library health, token cost, overlap, and the emilkowalski/skills verdict

Scope: all skills in `~/.agents/skills/` (169 before this audit) + the external `emilkowalski/skills` suite (21 skills, read line by line). Token figures are chars/4 estimates of each SKILL.md body — skills load on demand, so the always-on cost is descriptions; the figures below are the cost *when invoked*.

## 1. emilkowalski/skills — verdict

The suite is genuinely strong craft content (frequency gates, custom easing, delete-motion-first) and squarely anti-AI-slop: it exists to stop generic, over-animated AI UI. Installed verbatim it would muddy this stack: 21 overlapping triggers for the word "animation", the same decision framework duplicated across at least 4 skills, theatrical canned greeting lines in every skill, and broad-design skills (`apple-design`, `emil-design-eng` as an umbrella) competing with `impeccable`, the designated sole UI/UX owner. Adapted selectively (3 of 21), it fills a real gap — impeccable's own animate reference is 106 lines of principles; this adds spring physics, clip-path techniques, gesture velocity/damping, WAAPI-vs-JS tradeoffs, a strict motion review bar, and CLS measurement tooling.

| Skill | ~Tokens | Verdict | Reason |
|---|---|---|---|
| animate | 3,010 | SKIP — folded into animation-craft | Decision framework duplicated in emil-design-eng; standalone copy would muddy routing. |
| animate-expo | 4,485 | SKIP — wrong lane | React Native/Expo motion; react-native-guidelines already owns mobile. |
| animation-performance | 3,499 | SKIP — folded in | GPU/perf rules already in review-animations STANDARDS + animation-craft. |
| animation-vocabulary | 3,280 | SKIP — low value/token | Terminology lookup, 13k chars; not worth a trigger slot. |
| apple-design | 5,675 | SKIP — conflicts | Broad design principles = second design owner next to impeccable. |
| ask-emil | 1,312 | SKIP — persona | Canned-greeting Q&A persona, no production task value. |
| ask-sonner | 1,810 | SKIP — wrong library | Sonner-specific; this stack uses custom toasts. |
| break-ui | 3,650 | SKIP — learning exercise | Deliberately break UIs to learn; not production workflow. |
| choreograph | 3,892 | SKIP — duplicate | Stagger/entrance sequencing overlaps animate; fold in later only if needed. |
| emil-design-eng | 7,041 | ADAPTED (distilled) | 685 lines verbatim is bloat + greeting boilerplate; distilled into animation-craft. |
| find-animation-opportunities | 2,448 | SKIP — duplicate | Subset of improve-animations audit workflow. |
| fix-layout-shift | 2,981 | ADAPTED | Distinct CLS hunting tooling (script+video proof); no overlap with impeccable. Greeting stripped, dangling refs fixed. |
| gestures | 2,350 | SKIP — duplicate | Drag/gesture depth partially folded into animation-craft. |
| improve-animations | 2,153 | SKIP — second audit owner | Audit+plan workflow overlaps impeccable audit and review-animations; revisit only if a motion-debt backlog exists. |
| learn-taste | 2,281 | SKIP — meta | Essay-style learning skill, no task execution. |
| mobile-native | 4,213 | SKIP — wrong lane | Native iOS/Android patterns; mobile lane owned by react-native-guidelines. |
| pick-ui-library | 1,175 | SKIP — generic | Library-picking advice too shallow for this stack. |
| prototype | 2,010 | SKIP — duplicate | Overlaps impeccable shape/design and spike workflows. |
| remove-animations | 2,852 | SKIP — subset | Deletion-first audit already rule #1 in review-animations remedy hierarchy. |
| review-animations | 2,061 | ADAPTED | Narrow motion-code reviewer; kept STANDARDS.md, stripped greeting + unknown frontmatter, added impeccable boundary. |
| write-swift | 10,611 | SKIP — wrong stack | 42KB Swift skill; no Swift in this stack. |

**Installed adaptations** (MIT, attribution in-file): `animation-craft` (new distilled skill combining emil-design-eng + animate decision material, ~200 lines, motion-only scope), `review-animations` (upstream + STANDARDS.md; greeting and unknown frontmatter stripped; impeccable boundary added), `fix-layout-shift` (upstream + CATALOG.md + scripts/shifts.cjs; greeting stripped; dangling references to uninstalled sibling skills fixed). Registered in both AGENTS.md copies under Front-end boundary + Installed Scopes, explicitly *under* impeccable ownership.

## 2. Library-wide metrics (169 skills, pre-adaptation snapshot)

- Total if every skill were loaded at once: ~572,116 est. tokens (real cost is per-invocation; descriptions are always-on).
- Median skill: 243 lines. Largest: css-layout-diagnosis (2,003 lines / ~24,966 tok).
- Frontmatter contract: **0 violations** — every name matches its directory, every description ≤1024 chars, all names match the allowed pattern.
- Boundary lines: 113/169 skills lack an explicit "Not for X — use Y" boundary. This is the #1 precision/conflict risk and the cheapest systemic fix.
- MCP mentions: 17 skills; hosted-API dependencies: 10; macOS-only content: 23 skills (dead weight on this Linux box).

### Token offenders (TRIM candidates — split detail into references/ loaded on demand)

| Skill | Lines | ~Tokens | Note |
|---|---|---|---|
| css-layout-diagnosis | 2003 | 24,966 | 2,003 lines; also overlaps impeccable/react lanes. Split or retire in favor of fix-layout-shift for CLS + impeccable for design. |
| skill-library-curation | 980 | 19,033 | Meta-skill about curating skills; 980 lines to say it. Trim hard. |
| antislop | 733 | 14,467 | Family overlap (see clusters). Consolidate. |
| financial-model-audit | 341 | 12,879 | Large; overlaps audit-xls. Split references. |
| graphify | 817 | 12,577 | Load-bearing for the ladder, but 817-line command catalog belongs in references/. |
| dcf-model | 1264 | 12,377 | Finance cluster; split worked examples to references/. |
| claude-code | 783 | 10,251 | Delegate-CLI cluster; needs boundary vs codex/opencode. |
| frontend | 890 | 9,417 | Generic 890-line duplicate territory vs frontend-design/impeccable. Retire or narrow. |
| ai-seo | 501 | 9,401 | Large; overlaps seo-audit boundaries. Split. |
| humanizer | 648 | 8,606 | 648 lines for prose de-slopping; trim to checklists. |
| comps-analysis | 662 | 7,352 | Trim/split candidate |
| docx | 419 | 6,968 | Trim/split candidate |

### Near-duplicate descriptions (Jaccard > 0.45)

| Pair | Similarity | Recommendation |
|---|---|---|
| pptx-author ~ xlsx-author | 0.76 | Intentional parallel pair — keep both, no action. |
| claude-code ~ codex ~ opencode | 0.45–0.60 | Keep all three (different CLIs) but add explicit boundaries: each skill only for its own CLI. |
| antislop-code ~ antislop-copywriting ~ antislop-ui | 0.45–0.50 | Consolidate family (below). |

### Body-similar pairs (cosine > 0.90, top)

| Pair | Cosine | Recommendation |
|---|---|---|
| react-best-practices ~ vercel-react-best-practices | 1.00 | **Exact duplicate content under two names.** Keep `vercel-react-best-practices` (AGENTS-designated upstream owner), delete `react-best-practices`. |
| antislop ~ antislop-ui | 0.92 | Consolidate: keep `antislop` + `antislop-ui`; fold copywriting/human/layoutmobile/code unique rules into references or retire. |
| express-integration-testing ~ integration-test-infrastructure | 0.92 | Near-duplicate testing skills; keep one (integration-test-infrastructure), retire or redirect the other. |
| css-layout-diagnosis / financial-model-audit / deep-research / skill-library-curation / verifying-inherited-implementations cluster | 0.90–0.94 | Shared template boilerplate inflates similarity; the real fix is trimming each body (above), then re-measure. |

### Broken or stale references

- Skills with references to missing local files: 4 — gif-search: ['url']; site-architecture: ['/features/analytics']; yara-rule-authoring: ['../../README.md#scripts']; zeroize-audit: ['../../agents/0-preflight.md', '../../agents/1-mcp-resolver.md']
- Skills referencing `~/` paths that don't exist here (mostly hermes-specific): 17 — recommend repointing to config-dir resolution or marking hermes-only.

## 3. Overlap clusters & replacement recommendations

| Cluster | Members | Verdict |
|---|---|---|
| Frontend design (broad) | impeccable, frontend-design, frontend-design-review, design-taste-frontend (39MB assets), claude-design, figma-* (4), antislop family | **Keep `impeccable` as sole owner** (already AGENTS rule) + new motion trio under it. `design-taste-frontend`, `claude-design`, `figma-art-director/design-engineer/motion-designer/senior-designer` are removal candidates when you next prune; `frontend-design`/`frontend-design-review` overlap impeccable critique/audit modes. |
| Motion/animation | animation-craft (new), review-animations (new), fix-layout-shift (new), impeccable animate ref | **New trio replaces nothing;** it is the depth layer under impeccable. No other motion skill needed. |
| React performance | react-best-practices, vercel-react-best-practices | **Replace:** delete the generic duplicate, keep `vercel-react-best-practices`. |
| Delegate CLIs | claude-code, codex, opencode | Keep all three; add per-CLI boundaries (each skill: only its own binary). |
| Research | deep-research, research-lookup, literature-review, paper-lookup, citation-management | Keep the set but sharpen boundaries: paper-lookup = find papers/APIs, literature-review = review synthesis, research-lookup = evidence packets, deep-research = long-form reports, citation-management = BibTeX hygiene. |
| Finance/XLSX | xlsx, xlsx-author, audit-xls, clean-data-xls, 3-statement-model, dcf-model, lbo-model, comps-analysis, financial-model-audit | Keep `xlsx-author` for creation, `audit-xls` for QA; `financial-model-audit` overlaps audit-xls — trim/retire. Models (dcf/lbo/3-statement) are distinct methodologies, keep. |
| macOS-only (23) | apple-notes, apple-reminders, imessage, findmy, computer-use, etc. | **Removal candidates** — cannot function on Linux; zero loss here. |
| Office/docs | docx, pptx, pptx-author, ppt-template-creator, pdf | Keep; pptx-author/xlsx-author parallel pair is intentional. |

## 4. Recommended improvement order (no deletions beyond the emil adaptations were executed)

1. **Boundary pass (highest value, cheapest):** add a one-line `Not for X — use Y` to the 113 skills lacking one. Directly cuts mis-routing and muddying.
2. **Delete exact duplicate** `react-best-practices` (keep vercel- version).
3. **Trim token monsters** into on-demand references/: css-layout-diagnosis, skill-library-curation, antislop, graphify, dcf-model, claude-code, frontend.
4. **Consolidate antislop family** and express/integration testing pair.
5. **Retire macOS-only skills** on this Linux box (23) if/when pruning is approved.
6. **Fix stale hermes `~/` paths** or label those skills hermes-only.
7. Keep the new motion trio scoped under impeccable; do not add the remaining 18 emil skills (documented above).

*Method: automated scan of every SKILL.md (lines, est. tokens = chars/4, frontmatter contract, boundary presence, local-reference existence, MCP/API/macOS mentions, description Jaccard and body cosine similarity) + line-by-line read of emilkowalski/skills. Similarity scores use shared-template-sensitive word counts; treat pairs >0.90 as actionable, 0.45–0.75 description pairs as review-needed.*
