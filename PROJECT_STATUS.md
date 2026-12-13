# Project Status

Last updated: December 13, 2026

## Current State

InterCoach is a full-stack resume-feedback product: an Express/MongoDB API and a
React/Vite/TypeScript web client.

1. Log in (sign-ups are behind `REGISTRATION_ENABLED`, off by default)
2. Upload a PDF resume; text is extracted
3. Analyse it: six-area rubric, evidence-checked findings, ranked fixes
4. Save job descriptions and match a resume against them
5. Review everything from the dashboard, history and analytics pages
6. Refresh or log out of the active session

Anyone can see the product working at `/demo` without an account. The demo data
is produced by running a recorded model answer through the real scoring code.

Design rule throughout: **the model judges, code measures.** The model picks
ordinal levels, writes findings and suggests rewrites. Code verifies every quote,
counts what can be counted, caps ratings the counts contradict, computes every
score, ranks every list, and caches results by content.

## API Response Convention

Success responses use this envelope:

```json
{
  "statusCode": 200,
  "data": {},
  "message": "Success message",
  "success": true
}
```

Error responses use this envelope:

```json
{
  "success": false,
  "statusCode": 400,
  "message": "Error message",
  "errors": []
}
```

Some expected failure paths can include `data` when the client needs the persisted failed record, such as failed resume extraction or failed AI analysis generation.

## Sprint 3 Progress

Completed:

- S3-01: Refresh-token rotation, logout, and session invalidation.
- S3-04: Frontend client in `frontend/`, covering the full flow plus a public demo.
  Built and type-checked in CI.
- S3-06: Dockerfile and Docker Compose support.
- S3-07: OpenAPI documentation in `docs/openapi.yaml`.
- S3-08 Stage 1: rubric-based ordinal rating, code-computed weighted score,
  evidence-bound findings, evidence-bound and rubric-ranked recommendations,
  deterministic sampling.
- S3-08 Stage 2 (partial):
  - Code-computed resume signals (bullets, quantified bullets, stock phrases),
    given to the model as facts and used to cap contradicted levels.
  - Content-hash caching: identical text under the same rubric, prompt and model
    reuses the stored result. Seeds come from the text hash, not the document id.
  - Score bands share the dimension vocabulary (Weak / Adequate / Strong /
    Exceptional), so a resume rated strong everywhere is labelled Strong.
  - Match advice is structured and checked: it must name a missing skill and any
    resume line it cites must exist. Ranked must-haves first in code.
  - Alias- and symbol-aware skill matching (C++, C#, .NET, NodeJS = Node.js,
    k8s = Kubernetes; "go hiking" is not Go).

Partial:

- S3-05: CI runs API tests, a demo-fixture drift check, and the frontend build.
  Deployment automation still needs a chosen platform.
- S3-08 Stage 2 still open: target-role context and a calibration set of
  human-rated resumes.

Not started:

- S3-02: Cloud resume storage.
- S3-03: Background jobs for AI analysis.
- S3-09: Database migration and seed strategy.

## Validation

Latest validation date: December 13, 2026

```bash
npm test                    # API: 71 tests, 71 passing
cd frontend && npm run build  # type-check and production build
```

Test files:

- `test/analysis-scoring.test.js`: rubric weights, score determinism, score
  bands (including "rated L everywhere is labelled L"), evidence verification,
  ignoring a model-supplied score, dropping unverifiable findings, ranking
  recommendations by recoverable score.
- `test/resume-signals.test.js`: bullet and stock-phrase counting, caps only
  lowering, no cap on too few bullets, a cap changing the computed score.
- `test/skill-match.test.js`: C++/C#/.NET, short terms not matching inside longer
  ones, aliases, case-sensitive common words, 70/30 weighting, dedupe by alias.
- `test/match-recommendations.test.js`: must-have-first ranking, rejecting advice
  for non-missing skills or fabricated anchors, cache-key stability.
- `test/benchmark-analysis.test.js`: cost estimation and drift summaries for the
  paid benchmark script, with the provider stubbed.
- `test/smoke.test.js`: HTTP routes without a database: healthcheck, error
  envelope, registration on/off, auth rotation/reuse/logout, ownership checks,
  account-wide list endpoints, cache reuse without a model call, delete cascades,
  normalized 404.

## Request Order And Expected Response Fields

1. `GET /api/v1/health`
   - Expected status: `200`
   - Response fields: `success`, `statusCode`, `message`, `data`
   - `data` fields: `status`, `uptime`, `timestamp`, `database`

2. `POST /api/v1/auth/register`
   - Body: `{ name, email, password }`
   - Expected status: `201` when `REGISTRATION_ENABLED=true`, otherwise `403`
   - `data` fields: `user`, `accessToken`, `refreshToken`
   - Notes: `data.user` excludes `password`, `refreshToken`, and `sessionVersion`.

3. `POST /api/v1/auth/login`
   - Body: `{ email, password }`
   - Expected status: `200`
   - `data` fields: `user`, `accessToken`, `refreshToken`
   - Notes: login rotates the active session.

4. `POST /api/v1/auth/refresh-token`
   - Body: `{ refreshToken }`
   - Expected status: `200`
   - `data` fields: `user`, `accessToken`, `refreshToken`
   - Notes: the submitted refresh token is replaced by a new stored refresh token. Reusing an old refresh token invalidates the active session.

5. Store access token
   - Header format: `Authorization: Bearer <accessToken>`
   - Expected behavior: protected resume and analysis routes can read `req.user._id`.

6. `POST /api/v1/resumes`
   - Auth: required
   - Body: multipart form data with PDF field `resume`
   - Expected status: `201`
   - `data.resume` fields: `resumeId`, `fileName`, `filePath`, `fileSize`, `mimeType`, `extractedText`, `status`, `createdAt`, `updatedAt`

7. `GET /api/v1/resumes`
   - Auth: required
   - Expected status: `200`
   - `data.resumes` shape: array scoped to the authenticated user.

8. `GET /api/v1/resumes/:resumeId`
   - Auth: required
   - Expected status: `200`
   - Notes: another user's resume returns `404` or `403` depending on the endpoint path.

9. `POST /api/v1/analysis/resume/:resumeId`
   - Auth: required
   - Expected status: `201`, or `200` with `data.reused: true` when this resume's
     unchanged text was already analysed under the same rubric, prompt and model
   - `data.analysis` fields: `analysisId`, `resumeId`, `status`, `overallScore`, `scoreBand`, `dimensions` (with `adjustment`), `signals`, `strengths`, `weaknesses`, `strengthDetails`, `weaknessDetails`, `recommendations`, `recommendationDetails`, `aiModel`, `reusedFrom`, `rubricVersion`, `promptVersion`, `errorMessage`, `createdAt`, `updatedAt`

10. `GET /api/v1/analysis/:analysisId`
    - Auth: required
    - Expected status: `200`
    - Notes: another user's analysis returns `403`.

11. `GET /api/v1/analysis/resume/:resumeId`
    - Auth: required
    - Expected status: `200`
    - `data.analyses` shape: array scoped to the authenticated user.

12. `DELETE /api/v1/resumes/:resumeId`
    - Auth: required
    - Expected status: `200`
    - `data` fields: `resumeId`
    - Notes: also deletes the resume's analyses and matches.

    Account-wide lists (one query each, used by the dashboard): `GET /api/v1/analysis`
    and `GET /api/v1/matches`.

13. `POST /api/v1/auth/logout`
    - Auth: required
    - Expected status: `200`
    - `data` fields: `userId`
    - Notes: clears the stored refresh token and increments `sessionVersion`, so the previous access token is rejected on protected routes.

## Implemented Backend Features

- Express app with auth, resume, analysis, and health routes mounted under `/api/v1`.
- MongoDB connection through `MONGO_URI`.
- User registration and login with hashed passwords.
- JWT access token and refresh token generation on register/login.
- Refresh-token rotation with stored-token comparison.
- Logout/session invalidation through `sessionVersion` checks in JWT middleware.
- JWT-protected resume and analysis routes.
- Central Express error handling with preserved `ApiError` status codes.
- Normalized success and error response envelopes.
- Local CORS defaults for HTTP localhost clients and credentialed browser requests.
- Local PDF upload with Multer under `uploads/resumes/`.
- PDF text extraction through `pdf-parse`.
- Resume listing, detail fetch, and delete scoped to the authenticated user.
- Analysis creation for an owned processed resume.
- Rubric-based resume analysis: the model rates six weighted dimensions on a
  four-level ordinal scale, and `src/utils/analysisRubric.js` computes
  `overallScore` from those levels in code. The model never returns the score.
- Evidence-bound findings: every strength and weakness must cite a verbatim
  resume span (or a term confirmed absent). `src/utils/evidence.js` verifies each
  one and discards findings that cannot be checked.
- Evidence-bound, rubric-ranked recommendations: each suggestion names the
  dimension it serves, the resume line it changes, and an optional paste-ready
  rewrite. Ordering is computed in code from `computeScoreUpside` (the points
  still recoverable in that dimension), so the top suggestion is always the
  highest-leverage one and the order never changes between runs.
- Deterministic sampling on both providers (`temperature: 0`, `top_p: 1`, plus a
  seed derived from the resume text hash on OpenAI).
- Measured resume signals (`src/utils/resumeSignals.js`) given to the model as
  facts and used to cap contradicted levels, with the reason stored.
- Analysis cache keyed by a hash of text, rubric, prompt and model, scoped per user.
- Job-description matching: model extracts requirements once; code matches skills
  with aliases and symbol-aware boundaries and scores 70/30; model advice is
  structured and checked.
- Account-wide analysis and match list endpoints, and delete cascades.
- OpenAI and Gemini provider support through `src/services/ai/ai.service.js`.
- Analysis detail and per-resume analysis history scoped to the authenticated user.
- Safe `.env.example` with MongoDB, JWT, CORS, and AI provider placeholders.
- Inter Coach Postman collection aligned with the current API contract.
- OpenAPI documentation in `docs/openapi.yaml`.
- Dockerfile and Docker Compose local stack.
- GitHub Actions CI: API tests, demo-fixture drift check, frontend build.
- 71 automated tests through `npm test`, none needing a database or API key.
- `npm run demo:fixture` rebuilds the public demo from the real scoring code.
- Self-run analysis benchmark through `npm run benchmark:analysis`. It makes paid API calls, so it stays out of `npm test` and CI.

## Environment

Required for local MVP use:

- `PORT`
- `MONGO_URI`
- `CORS_ORIGIN`
- `ACCESS_TOKEN_SECRET`
- `ACCESS_TOKEN_EXPIRY`
- `REFRESH_TOKEN_SECRET`
- `REFRESH_TOKEN_EXPIRY`
- `AI_PROVIDER`
- Optional `REGISTRATION_ENABLED` (`true` to allow sign-ups)
- Either `OPENAI_API_KEY` and optional `OPENAI_MODEL`, or `GEMINI_API_KEY` and optional `GEMINI_MODEL`

The local `.env` should remain ignored and must not be committed.

## Repository Notes

- The API lives in `src/`; the React + Vite + TypeScript client lives in
  `frontend/` and consumes the same contract.
- `PROJECT_STATUS.md`, `MVP_TASKS.md`, design docs, Postman collections, tests, Docker files, and OpenAPI docs should be tracked.
- `uploads/`, `.env`, `node_modules/`, and local-only Postman metadata remain ignored.
