# Resume Evidence

Every figure here is a static count taken from the repository on 2026-12-13
(source, config, tests, git metadata). None of it is runtime data: there are no
user counts, traffic numbers or production metrics in this repo.

## Stack
- **API**: Node.js 22 (ESM), Express 5.2.1, Mongoose 9.7.0 (MongoDB), `jsonwebtoken` 9.0.3, `bcryptjs` 3.0.3, `multer` 2.2.0, `pdf-parse` 2.4.5. — `package.json`
- **Web**: React 19.2.8, TypeScript 7.0.2, Vite 8.1.5, Tailwind CSS 4.3.3, React Router 8.3.0, React Hook Form 7.83 + Zod 4.4.3, Axios 1.18.1. — `frontend/package.json`
- **AI**: OpenAI Chat Completions and Google Gemini `generateContent`, selected by `AI_PROVIDER`; defaults `gpt-4.1-mini` / `gemini-2.5-flash`. — `src/services/ai/ai.service.js`
- **Infra**: Dockerfile (`node:22-alpine`, non-root user), Docker Compose (API + MongoDB 7), GitHub Actions. No cloud deployment config in the repo.

## Scale
- API source: **~3,990 lines** across `src/**/*.js`.
- Web source: **~6,220 lines** across `frontend/src/**/*.ts(x)`, 15 pages.
- Tests: **71 test cases** in 6 files, ~1,600 lines. — `test/*.js`
- **23 HTTP routes**: 20 versioned API routes plus `/`, `/health`, `/api/v1/health`.
  - Auth (4), Resumes (4), Analysis (4, incl. account-wide `GET /analysis`), Job descriptions (4), Matches (4, incl. account-wide `GET /matches`).
- OpenAPI spec documents **16 path templates**. — `docs/openapi.yaml`
- 21 Postman requests (Health, Auth, Resume, Analysis). — `postman/collections/`

## Core design: the model judges, code measures
- The model rates **6 weighted dimensions** (impact 25, technical depth 20, role relevance 15, structure 15, progression 15, signal quality 10) on a **4-level ordinal scale**. It never outputs a number. — `src/utils/analysisRubric.js`
- The **0-100 score is computed in code**: sum(level/3 × weight), rounded once. Same levels in, same score out; covered by a 25-iteration stability test. — `computeOverallScore`, `test/analysis-scoring.test.js`
- **Evidence verification**: every finding must quote the resume (3-20 words) or name a term that is absent (≤6 words). Both strings are normalised (case, punctuation, PDF line breaks) and checked with a substring search; failures are discarded. A run where nothing survives is marked failed rather than shown empty. — `src/utils/evidence.js`, `src/modules/analysis/analysis.validation.js`
- **Measured signals**: code counts bullets, bullets containing a number (years excluded) and 22 stock phrases. The counts go into the prompt as facts and **cap** levels they contradict (e.g. impact cannot be strong when under 25% of bullets are quantified). Caps only lower, never raise, and the reason is stored and shown. — `src/utils/resumeSignals.js`
- **Ranking in code**: each recommendation inherits its dimension's recoverable points, (3 − level)/3 × weight, and the list is sorted by that, with deterministic tie-breaks. The order cannot contradict the score. — `computeScoreUpside`
- **Score bands share the level vocabulary** with thresholds 33/67/90, so a resume rated L on every dimension is labelled L (tested for all four levels).
- **Content-hash cache**: sha256 of (resume text, rubric version, prompt version, model), scoped per user. Re-analysing unchanged text returns the stored result with no model call; a re-upload of the same text copies it. Seeds derive from the text hash. — `src/modules/analysis/analysis.service.js`
- **Versioning**: every analysis stores `rubricVersion` and `promptVersion`, so old scores stay explainable after tuning.

## Job-description matching
- The model extracts must-have / nice-to-have skills once per job post; the result is stored.
- **Match score is computed in code**: must-have coverage × 70 + nice-to-have coverage × 30. — `src/utils/skillMatch.js`
- Skill matching uses **36 alias groups** (NodeJS = Node.js, Postgres = PostgreSQL, k8s = Kubernetes) and **symbol-aware boundaries**, because `\b` cannot match around `C++`, `C#` or `.NET`. Common English words (Go, R, Swift, Express, Spring) only match with technology casing, so "go hiking" is not Go.
- **Checked advice**: each suggestion must name a skill code found missing, and any resume line it cites must exist; otherwise it is dropped. Ranked must-haves first in code. If nothing is missing, the model is not called. — `src/modules/match/match.validation.js`

## Security
- JWT access + refresh tokens with separate secrets; both carry a `sessionVersion`.
- **Refresh-token rotation with reuse detection**: a stale or mismatched refresh token clears the session and bumps `sessionVersion`, invalidating every outstanding access token. Logout uses the same mechanism. — `src/modules/auth/auth.controller.js`, `src/middleware/auth.middleware.js`
- bcrypt password hashing (10 rounds, only on change).
- Ownership checks on every resume, analysis, job-description and match path, covered by negative tests (403/404).
- Upload: `.pdf` allowlist, 5 MB cap, and a `%PDF-` magic-byte check after upload with cleanup of rejected files.
- Sign-ups behind `REGISTRATION_ENABLED` (off by default), answered in the standard error envelope.
- Prompt-injection guard: resume and job text are fenced as untrusted data in every prompt.
- 16 kB JSON body limit; CORS allowlist.

## Data
- 5 collections: User, Resume, Analysis, JobDescription, Match.
- Indexes: 11 single-field, 1 unique (email), **8 compound** (user/resume/job + `createdAt`, and `{user, cacheKey, status}` for cache lookups).
- Deleting a resume cascades to its analyses and matches; deleting a job description cascades to its matches.
- Account-wide list endpoints replace the dashboard's former 2N+1 requests with 3 parallel requests, each a single query with `populate`.

## Frontend
- Analysis page: score breakdown where each area shows its points and the total adds up to the score; code caps shown with their reasons; the resume rendered with every quoted line highlighted (green/red/amber), and each finding links to its line.
- Match page: must-have / nice-to-have split with the score formula written out.
- **Public demo** (`/demo`): a fictional resume plus a recorded model answer run through the real backend code (verifier, caps, scorer, ranker, skill matcher). Shows a fabricated quote being discarded, a rating being capped, and fixes being re-ranked.
- Route-level code splitting: entry bundle 397 kB (was 570 kB) with 14 page chunks.

## Testing and CI
- 71 tests, none needing a database or API key:
  - Scoring and evidence (25), resume signals (5), skill matching (7), match advice and cache key (5), benchmark helpers (9), HTTP routes (20).
- HTTP tests start Express on a random port and stub Mongoose statics, covering auth rotation/reuse/logout, ownership, list endpoints, cache reuse **without a model call** (fetch is trapped), and delete cascades.
- CI (GitHub Actions): API tests; a **demo drift check** that rebuilds the demo data from the scoring code and fails if it differs from the committed file; frontend type-check and build.
- `npm run benchmark:analysis`: self-run, paid benchmark that measures cost per call and run-to-run score drift. Excluded from tests and CI.

## Not measured / not present
- No production deployment, users, traffic, latency or cost data.
- No calibration set of human-rated resumes yet, so agreement with human reviewers is unmeasured.
- No background queue; model calls run inside the request.
- No cloud object storage; PDFs are stored on local disk.
- No database migrations or seed tooling.

## Strongest points for a resume
1. **LLM output made auditable**: model limited to ordinal judgements with quoted evidence; code verifies quotes, caps contradicted ratings, computes the score and ranks fixes. Every number in the UI can be added up by hand.
2. **Determinism by design**: greedy decoding plus content-derived seeds, then a content-hash cache so identical input gives an identical result at zero marginal cost.
3. **Deterministic, alias-aware skill matcher** fixing `\b` failures on C++/C#/.NET, with checked, ranked gap advice.
4. **Refresh-token rotation with reuse detection** via a `sessionVersion` counter, tested end to end.
5. **Demo built from production code**, with CI failing if the demo drifts from the scorer.
6. 71 tests, OpenAPI, Docker, and CI that builds both apps.
