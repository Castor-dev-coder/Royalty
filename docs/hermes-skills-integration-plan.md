# Hermes Skills Integration Plan — candidates, standards gate, phased execution

Status: **PLAN ONLY — nothing integrated yet.** Sources compared against the installed library (`~/.agents/skills`, 172 skills). Integration requires your approval after Phase 0 (below).

## Source identification

- **“hermes-claude-skills”**: no repo by that name exists under `Castor-dev-coder`. The matching local/GitHub source is your own **`Castor-dev-coder/claude-hermes-recovery`** (local: `~/claude-hermes-recovery`, 124 unique skill names, 140 files).
- **AttilaHuns288452/hermes-workflow**: identical to local clone `~/hermes-workflow` (remote verified). 1,317 unique skill names / 1,365 files — a mirrored ecosystem tree, of which ~141 are their curated core (`.hermes_ecosystem.json` classification) and the rest vendored duplicates/collections.
- **`~/.local/share/hermes-skill-sources`**: contains the attila tree again plus `hermes-ponytail` (ponytail, ponytail-audit/-debt/-gain/-help/-review).
- Overlap with installed library: attila 81 names (1 identical, 65 source-smaller, 18 source-larger); claude-hermes-recovery 87 names (11 identical, 73 source-smaller, 9 source-larger).

## Standards gate (every candidate must pass all of these)

1. **No API/MCP**: local CLI/files only; hosted-API or MCP-server instructions stripped or the skill rejected (your standing rule).
2. **Token-efficient**: SKILL.md ≤ ~350 lines, or long tail split into on-demand `references/`; description ≤1024 chars.
3. **Precise triggers + boundary**: frontmatter name = dir; explicit `Not for X — use Y` boundary naming the installed owner it must not shadow.
4. **Non-contaminating**: no hardcoded machine/user/project paths (e.g. `~/.hermes/...`, `/home/jeremy/...`), no other-project names; generic placeholders.
5. **Non-muddied**: single owner per domain per AGENTS.md routing — new skills must fill a gap or explicitly sit *under* an existing owner.
6. **Accurate+usable**: commands/paths referenced actually exist on this machine (binaries, files); Windows/macOS-only instructions removed or the skill rejected.
7. **Licensed**: MIT/Apache/free for adaptation, with attribution + SYNC_MANIFEST entry (source repo, commit, local edits).
8. **Verified after install**: frontmatter parses, skill registers, spot-trigger test + rerun of skills audit shows no regressions.

## Candidate pool A — your `claude-hermes-recovery` (37 new-only skills)

Highest-trust source (your own curated repo). Pre-screened by size/flags; Phase 0 deep-reads the shortlist.

| Skill | Lines | ~Tokens | Boundary? | Flags |
|---|---|---|---|---|
| adversarial-panel-prep | 69 | 1,148 | N |  |
| ai-provider-integration | 137 | 1,693 | N |  |
| bom-pricing-audit | 92 | 2,285 | Y |  |
| browser-catalog-inspection | 74 | 1,625 | Y |  |
| claim-and-source-audit | 87 | 2,313 | N |  |
| code-review | 607 | 2,993 | Y |  |
| dev-mock-data-layer | 180 | 2,671 | Y |  |
| extract-design | 87 | 835 | Y |  |
| field-specific-form-validation | 137 | 1,998 | N |  |
| figma-rest-workflow | 55 | 1,722 | Y | MCP |
| firecrawl-research-workflow | 76 | 1,802 | N | MCPAPI |
| frontend-workflow | 124 | 4,169 | Y | MCP |
| github-skill-curator | 94 | 2,272 | N | MCP |
| gsap-core | 255 | 3,668 | N |  |
| gsap-frameworks | 267 | 2,640 | Y |  |
| gsap-performance | 80 | 1,026 | N |  |
| gsap-plugins | 434 | 5,368 | N |  |
| gsap-react | 137 | 1,632 | N |  |
| gsap-scrolltrigger | 296 | 4,572 | Y |  |
| gsap-timeline | 108 | 1,084 | N |  |
| gsap-utils | 285 | 3,012 | N |  |
| hardware-electrical-feasibility | 95 | 1,989 | N |  |
| hermes-agent-skill-authoring | 215 | 3,613 | Y | MCPAPI |
| inspecting-hermes-desktop-dom | 160 | 1,557 | N |  |
| investigation-to-implementation | 224 | 3,055 | Y |  |
| luxury-interactive-web | 130 | 1,949 | Y |  |
| mutation-testing | 84 | 1,353 | N |  |
| paper-crosspage-editor | 66 | 1,775 | N |  |
| philippines-ncr-market-research | 76 | 1,885 | Y |  |
| react-component-testing | 85 | 2,218 | N |  |
| research-defense-suite | 142 | 3,316 | N |  |
| survey-instrument-audit | 197 | 2,779 | Y |  |
| system-architecture-qa | 85 | 1,223 | Y |  |
| transitions-dev | 258 | 6,444 | N |  |
| ui-action-feedback | 83 | 1,015 | Y |  |
| web-design-guidelines | 40 | 307 | N |  |
| weekly-refact-check | 62 | 1,174 | N |  |

**Pre-screen verdicts (to confirm in Phase 0):**
- **Strong candidates:** `research-defense-suite`, `adversarial-panel-prep` (pick one after diff — same defense-prep niche), `claim-and-source-audit`, `survey-instrument-audit`, `hardware-electrical-feasibility` + `bom-pricing-audit` (IoT capstone pair), `mutation-testing`, `web-design-guidelines` (40 lines), `extract-design`, `ui-action-feedback` (fold into animation-craft as reference if overlapping).
- **Hold:** GSAP set (`gsap-core` 255 lines, `gsap-performance`, `gsap-timeline`, `gsap-react` lean enough; `gsap-plugins`/`gsap-scrolltrigger`/`gsap-utils` large) — only if GSAP is actually adopted; today `animation-craft` specifies CSS/WAAPI/Motion, not GSAP.
- **Skip by standards:** `firecrawl-*` and `hermes-agent-skill-authoring` (API/MCP flags), `frontend-workflow` (MCP + overlaps impeccable), `code-review` 607 lines (overlaps code-review-and-quality — Phase 0 diff only if we suspect better rules), `figma-rest-workflow` (MCP), `inspecting-hermes-desktop-dom` (hermes-runtime lock-in), `luxury-interactive-web` (aesthetic niche overlapping design-taste/impeccable), `philippines-ncr-market-research` (one-off recipe, not a reusable skill).
- **Maybe:** `dev-mock-data-layer`, `field-specific-form-validation`, `system-architecture-qa`, `investigation-to-implementation` (only if Phase 0 diff shows non-overlapping value vs existing owners).

## Candidate pool B — Attila hermes-workflow, domain-relevant new-only (leanest first)

155 skills match your work domains by name; the 40 leanest:

| Skill | Lines | ~Tokens | Boundary? | Flags |
|---|---|---|---|---|
| documentation-template | 28 | 269 | N |  |
| accessibility-audit | 27 | 303 | N |  |
| usability-test-plan | 33 | 393 | N |  |
| nano-pdf | 54 | 399 | N | API |
| click-test-plan | 39 | 402 | N |  |
| test-scenario | 39 | 424 | N |  |
| accessibility-test-plan | 43 | 438 | N |  |
| seo-profound | 43 | 441 | N | API |
| seo-unlighthouse | 48 | 441 | N | API |
| a-b-test-design | 42 | 444 | N |  |
| design-token-audit | 41 | 446 | N |  |
| seo-bing | 48 | 508 | N | API |
| design-qa-checklist | 58 | 512 | N |  |
| presentation-deck | 42 | 518 | N |  |
| prediction-market-oracle-research | 64 | 546 | N |  |
| market-research | 76 | 556 | N |  |
| firecrawl-market-research | 76 | 558 | N | API |
| seo-ahrefs | 53 | 576 | N | MCP |
| firecrawl-lead-research | 84 | 579 | N | API |
| seo-seranking | 52 | 581 | N | MCPAPI |
| firecrawl-qa | 81 | 586 | N | API |
| "pdf" | 68 | 629 | N |  |
| browser-qa | 88 | 644 | N | MCP |
| firecrawl-seo-audit | 80 | 647 | N | API |
| keyword-intent-matching | 31 | 761 | N |  |
| pinecone-research | 109 | 762 | N | API |
| research-synthesis | 102 | 790 | N |  |
| information-architecture | 50 | 795 | Y |  |
| skill-library-audit | 31 | 810 | N | MCP |
| critique-information-density | 46 | 818 | N |  |
| spreadsheet-to-product-research | 67 | 826 | N |  |
| paper | 84 | 845 | N |  |
| firecrawl-deep-research | 109 | 867 | Y | API |
| remotion-video-creation | 44 | 884 | N |  |
| html-prototype-flow-audit | 48 | 893 | N |  |
| research-ops | 113 | 898 | Y |  |
| release-audit | 68 | 909 | Y |  |
| audit-verify-explain-grade-5 | 105 | 919 | N |  |
| seo-sitemap | 119 | 949 | N |  |
| visa-doc-translate | 118 | 952 | N |  |

**Pre-screen notes:** most are micro-skills (27–115 lines) — cheap to adopt *if* content survives Phase 0 reading, but the tree is full of vendored duplicates (same skill copied across collections), so provenance/canonical-copy selection matters. `capstone-proposal-polish`, `capstone-project-evaluation`, `accessibility-audit`, `design-token-audit`, `browser-qa` (MCP-flagged — scrub or skip), `ai-presenter-video`, `docx-editing` (77 dense lines vs our docx 419 — Phase 0 replacement candidate), `design-qa-checklist` are the interesting subset. All `firecrawl-*` and M/API-flagged entries fail gate #1 unless scrubbed to local-only equivalents we already own.

## Candidate pool C — same-name overlaps where the source copy is ≥30% smaller

Smaller is a *hypothesis* (could be trimmed-down or could be gutted) — Phase 0 diffs each before any swap. Shortlist from claude-hermes-recovery first (your own repo = you likely trimmed these intentionally):

| Skill | Ours (tok) | Recovery (tok) | Saving |
|---|---|---|---|
| docx | 6,986 | 1,713 | −75% |
| thesis-writing | 1,350 | 496 | −63% |
| knowledge-retrieval | 1,340 | 764 | −43% |
| api-and-interface-design | 3,745 | 2,524 | −33% |

Attila tree has 15 more such candidates (full list in the compare JSON); treat identically — diff first, swap only with backup + trigger spot-test.

## Candidate pool D — hermes-ponytail set (in hermes-skill-sources)

| Skill | Lines | ~Tokens |
|---|---|---|
| ponytail | 93 | 1,177 |
| ponytail-audit | 38 | 358 |
| ponytail-debt | 42 | 374 |
| ponytail-gain | 48 | 426 |
| ponytail-help | 69 | 629 |
| ponytail-review | 53 | 526 |

Ponytail = lean/minimal-code philosophy set. Likely overlaps `karpathy-guidelines`, `simplify-code`, `humanizer`. Phase 0 measures and diffs; expect “mine for 2–3 rules, skip the set.”

## Process improvements worth adopting from Attila (non-skill)

1. **Token Saver Probe Chain** (their INTEGRATION.md): detect project → CodeGraph (~300 tok) → Graphify (~300 tok) → read_file last-resort. We already run the CLI version of this via knowledge-retrieval v2 — adopt their *tier gate* idea explicitly: trivial questions skip retrieval entirely (already in KR v2 step 0), formalize the tier wording in AGENTS ladder.
2. **Public-quality CI idea** (`.github/workflows/public-quality.yml`): adapt as a *local* pre-commit/audit gate — our skills_audit.py already checks most rules; wire it as a `git` hook or manual gate, no hosted CI needed.
3. **SYNC_MANIFEST provenance**: adopt `~/.agents/skills/SYNC_MANIFEST.json` recording every adapted skill’s source repo + commit + local edits (already the pattern used for the Emil trio attribution footers — formalize it).
4. **Ecosystem audit script** (`scripts/ecosystem-audit.py` in attila tree): diff against our audit script in Phase 0; borrow any checks we lack (e.g. duplicate-tree detection).

## Execution plan (after your approval)

**Phase 0 — Deep diff (no installs):** read shortlist A+B+D candidates line-by-line; score each against the 8-point gate; output a go/no-go table per skill. *Gate: you approve the shortlist.*
**Phase 1 — Adapt & install approved candidates:** strip hermes-runtime/API/MCP references, add boundaries, normalize frontmatter (name=dir, desc ≤1024), attribution + SYNC_MANIFEST entries, register owners in both AGENTS.md copies. Backups of any touched skill first.
**Phase 2 — Replacements (only diff-proven):** swap same-name skills one at a time where the source copy is smaller *and* passes the gate; trigger spot-test each; rollback is one `mv` from backup.
**Phase 3 — Verify:** rerun skills audit (contract/boundary/token deltas), contamination + API/MCP greps on all touched files, KR benchmark spot tasks (hero locate in Royalty + greek-gods) to prove no retrieval regression; append results to this file.

**Explicit non-goals:** no wholesale tree imports (1,365-file mirrors stay out), no MCP servers, no hosted APIs, no Windows/PowerShell installers, no hermes-runtime coupling. Anything failing the gate stays out, however interesting.

*Data: automated inventory diff vs `~/.agents/skills` (names, SHA-256 of SKILL.md bodies, lines/tokens, boundary/MCP/API flags) over attila-hermes-workflow (local clone of AttilaHuns288452/hermes-workflow), Castor-dev-coder/claude-hermes-recovery, and hermes-skill-sources incl. hermes-ponytail. Raw compare data: `/tmp/opencode/hermes-compare.json`.*

---

## Phase 0 results — ADAPT shortlist (problems to fix during adaptation)

Deep-read completed. Only skills passing the standards gate enough to proceed to Phase 1 adaptation are listed; everything else is skipped by default (see pools above for the full evaluated set).

### New installs (adapted)
1. **research-defense-suite** — hermes metadata block; `related_skills` dangles (philippines-ncr-market-research, paper-crosspage-editor, weekly-refact-check not installed); §12 Hermes-scheduler wording; overlaps thesis-writing → add audit-vs-drafting boundary on both sides.
2. **adversarial-panel-prep** — hermes metadata; overlaps defense-suite §11 → boundary: standalone defense prep vs full audit coordination.
3. **claim-and-source-audit** — procedure list numbering breaks at items 16–17 (duplicated/reordered tail); hermes metadata; no boundary vs grounded-citations/citation-management.
4. **survey-instrument-audit** — hermes metadata; cross-ref to financial-model-audit references/scripts (verified they exist here); otherwise the cleanest candidate (bundled references/, internal Not-for).
5. **hardware-electrical-feasibility** — hermes metadata; closing architecture-reset section is one project's ventilation/dehumidification specifics → generalize or drop; no boundary line.
6. **bom-pricing-audit** — hermes metadata; duplicated "For every line item show:" paragraph mid-procedure (reorder/dedupe); no boundary line.
7. **mutation-testing** — project-flavored examples (advisory_engine.py, humidity `mk()` helper) → generalize; missing license header (repo MIT applies); no boundary line.
8. **ui-action-feedback** — hermes metadata; dangling related_skills (frontend-patterns, browser-ui-verification); must bundle templates/; boundary vs animation-craft (notification semantics vs motion craft).
9. **field-specific-form-validation** — overlaps zod-validation-expert → boundary (shared UX+API rulebook vs schema mechanics); references file verified present.
10. **react-component-testing** — duplicated "getByText matches more..." bullet (editorial dup); hermes metadata; boundary vs webapp-testing (jsdom components vs browser E2E).
11. **dev-mock-data-layer** — hermes metadata; references verified present; boundary vs testing (browser-persisted mock backends only).
12. **system-architecture-qa** — hermes metadata; dangling related skill (paper-crosspage-editor); boundary vs system-architecture (verify flows vs design them).
13. **capstone-project-evaluation** (Attila) — dated PH IoT facts (researched 2026-08, needs re-verify dating); Windows python path in .doc extraction; mandated group-chat/emoji output style (another user's preference — make optional); hermes metadata.

### Merge / fold-in (no new skill)
14. **docx (MERGE)** — ours lacks tracked-changes/comments/XML surgery; recovery copy (claude/skills/docx, 1,713 tok) has redlining + comment machinery and bundled scripts/office helpers (verified present), but assumes npm `docx` preinstalled and its LICENSE.txt terms must be verified before verbatim copying. Plan: keep our python-docx core, fold in redlining/comments + Attila docx-editing dump/edit scripts as references.
15. **thesis-writing (FOLD-IN)** — Attila `capstone-proposal-polish` 7-item dead-end checklist → `thesis-writing/references/proposal-checklist.md`. Source problems: Windows-only workflow (C:/Users python path, git-bash antiword, PowerShell COM) and UCC-specific preferences presented as universal — extract checklist only, scrub the rest.

### Explicitly not shortlisted
thesis-writing and knowledge-retrieval recovery copies (pre-expansion/pre-v2 stubs — ours are newer and benchmark-proven); api-and-interface-design recovery copy (strict subset of ours); GSAP set (hold until GSAP adoption); all firecrawl/API/MCP-flagged skills; hermes-runtime-specific skills; ponytail set (behavior-locking persistence conflicts with reporting workflows; ladder already covered by karpathy-guidelines).
