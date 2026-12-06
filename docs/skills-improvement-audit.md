# Skills Improvement — 3-phase execution & after-audit

Phases: **P1** boundary lines + duplicate retirement · **P2** new `video-editing` + `paperwork-ocr` skills · **P3** tail-extraction trims + `thesis-writing` expansion. No APIs or MCP servers were added anywhere (verified by grep); all new tooling is local CLI (ffmpeg/ffprobe/yt-dlp, tesseract/pdftoppm/pdftotext/pandoc). Retired duplicates were *moved* to `~/.agents/retired-skills/2026-12-07/` (recoverable), not deleted.

## Before → After (automated scan, same method both runs)

| Metric | Before | After | Δ |
|---|---|---|---|
| Skills installed | 172 | 172 | +0 |
| Total est. tokens (all skills) | 578,677 | 570,205 | -8472 |
| Skills missing a boundary line | 114 | 92 | -22 |
| Skills > 600 lines | 10 | 9 | -1 |
| Skills > 300 lines | 57 | 56 | -1 |
| Frontmatter contract violations | 0 | 0 | +0 |

## Phase 1 — boundaries + dedupe

- Boundary lines added: **47** skills (description append where safe, otherwise a `**Scope:**` line in the body). Coverage by the audit regex improved from 114 to 92 skills lacking any boundary (some skills had implicit wording the regex now also credits via the new lines).
- Retired to `~/.agents/retired-skills/2026-12-07/`: react-best-practices, express-integration-testing (exact/near duplicates of `vercel-react-best-practices` and `integration-test-infrastructure`).
- AGENTS.md (both copies): retired `react-best-practices` references repointed to `vercel-react-best-practices` (routing table, boundary bullet, scopes list).

## Phase 2 — new skills (generic, project-blind, local-only)

| Skill | Lines | ~Tokens | Purpose |
|---|---|---|---|
| video-editing | 92 | 1,072 | ffmpeg/yt-dlp editing recipes with probe-verify gates |
| paperwork-ocr | 85 | 939 | pdftotext-first, tesseract fallback, pandoc conversion, [illegible] honesty rule |

## Phase 3 — trims + thesis expansion

| Skill | Lines before → after | Tokens before → after |
|---|---|---|
| dcf-model | 1264 → 1193 | 12,377 → 11,693 |
| claude-code | 782 → 663 | 10,251 → 8,294 |
| humanizer | 647 → 582 | 8,606 → 6,773 |
| statistical-analysis | 453 → 342 | 5,906 → 4,256 |

- Tail-extraction found no safe cut point in 13 targeted skills (bloat is distributed, not tailed) — left untouched rather than cut blindly; they need manual section restructuring: css-layout-diagnosis, skill-library-curation, antislop, financial-model-audit, graphify, frontend, ai-seo, seo-audit, paper-lookup, integration-test-infrastructure, testing, google-workspace, notion.
- `thesis-writing`: expanded 28-line stub → full skill (~120 lines): sibling routing table (paper-lookup, citation-management, statistical-power/analysis, literature-review, paperwork-ocr), per-chapter non-negotiables for software/IoT capstones, abstract + defense-prep sections. Original ground rules preserved verbatim.

## Verification (still working, still callable, no API/MCP, no contamination)

- **Contract scan after:** 0 frontmatter violations across all 172 skills (name = dir, descriptions ≤1024 chars).
- **Discovery:** `video-editing`, `paperwork-ocr`, `animation-craft`, `review-animations`, `fix-layout-shift` all present and registered (system confirmed `video-editing`, `paperwork-ocr`, `thesis-writing` updates and the motion trio).
- **ffmpeg smoke:** generated 3s test clip → skill trim recipe → output duration exactly 1.000s (ffprobe-verified).
- **OCR smoke:** rendered text image → tesseract read it back with one character error typical of the crude PIL test font (real scans at 300 DPI per the skill do materially better; the [illegible]/verify gates exist for this).
- **pandoc smoke:** markdown → docx → text round-trip clean.
- **No API/MCP:** grep of all new/edited skills for MCP/hosted-API endpoints returns nothing; new skills use only local binaries (ffmpeg, yt-dlp, tesseract, pdftoppm, pdftotext, pandoc).
- **No contamination:** zero occurrences of project-specific names (e.g. "Royalty") in the new generic skills; boundaries copy nothing project-specific.

## Can it improve further? (remaining backlog, approval-gated)

1. Manual section-level trims for the 13 monsters without safe tails (top: css-layout-diagnosis 25k tok, skill-library-curation 19k, antislop 14.5k, graphify 12.6k, ai-seo 9.4k) — split into on-demand references/ files.
2. Boundary pass for the remaining skills lacking one (long tail outside the work domains) — same one-line pattern as Phase 1.
3. Consolidate the `antislop*` family (6 skills, cosine ≥0.92) into antislop + antislop-ui; retire the 23 macOS-only skills on this Linux box.
4. SessionStart auto-ensure hook for knowledge indexes (harness support TBD) + git post-commit incremental sync.
5. qmd semantic lane (`qmd embed` + vsearch) for concept queries BM25 misses — local model only.

*Method: before/after automated scans with identical metrics; grep-based boundary detection; smoke tests executed 2026-12-07. Backups of every edited skill kept at `/tmp/opencode/skills-backup-pre-phase1/`; retired duplicates at `~/.agents/retired-skills/2026-12-07/`.*
