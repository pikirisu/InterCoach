# InterCoach

Resume feedback that shows its working. Upload a PDF and InterCoach rates it on
six areas, quotes the exact line behind every finding, ranks the fixes by how
many points they win back, and checks your fit against a job post.

**Try it without an account:** run the frontend and open `/demo`. It shows a full
analysis of a fictional resume, produced by the real scoring code.

## The idea: the model judges, code measures

Language models are good at reading a resume and bad at producing a stable
number. So InterCoach splits the work:

| Step | Done by | Why |
| --- | --- | --- |
| Rate six areas as weak / adequate / strong / exceptional | Model | Needs judgement; picking from four labels is far more stable than guessing 0-100 |
| Back every finding with a quote from the resume | Model, **checked in code** | Quotes that are not in the resume are thrown out |
| Count bullets, numbered bullets and stock phrases | Code | Countable, so never estimated |
| Lower a rating the counts contradict | Code | "Strong impact" with 1 in 10 bullets quantified is not allowed. Caps only lower |
| Turn ratings into a 0-100 score | Code | Fixed weights; the same ratings always give the same score |
| Order the fixes | Code | By points recoverable (weight x steps left), so the order can never disagree with the score |
| Reuse results for unchanged text | Code | Cached by a hash of text + rubric + prompt + model: same resume, same score, no second model call |
| Pull required skills from a job post | Model | Unstructured text; run once and stored |
| Check each skill against the resume and score the match | Code | Alias-aware text match (NodeJS = Node.js, k8s = Kubernetes, C++ / C# / .NET handled), must-haves 70%, nice-to-haves 30% |
| Suggest how to close each gap | Model, **checked in code** | Must name a skill that is really missing and quote a line that really exists |

Every rating, cap and point total is shown in the UI, so a user can add the
score up themselves.

## Features

- PDF upload with magic-byte validation and text extraction.
- Resume analysis: six-area rubric, evidence-checked strengths and weaknesses,
  ranked fixes with paste-ready rewrites, the resume shown with every quoted line
  highlighted.
- Job-description matching with a visible score formula and checked advice.
- Dashboard, history and analytics over all of a user's resumes.
- JWT auth with refresh-token rotation, reuse detection and logout.
- Public demo page built from a recorded model answer run through the real code.

## Stack

- **API:** Node.js 22, Express 5, MongoDB with Mongoose, JWT, Multer, `pdf-parse`,
  OpenAI or Gemini.
- **Web:** React 19, Vite, TypeScript, Tailwind CSS 4, React Router.
- **Quality:** Node's built-in test runner, GitHub Actions, OpenAPI, Postman, Docker.

## Run it locally

```bash
# API
npm install
copy .env.example .env      # set MONGO_URI, JWT secrets, and an OpenAI or Gemini key
npm run dev                 # http://localhost:3000/api/v1/health

# Web
cd frontend
npm install
copy .env.example .env      # VITE_API_BASE_URL, defaults to http://localhost:3000/api/v1
npm run dev                 # http://localhost:5173, demo at /demo
```

Or start the API and MongoDB together with `docker compose up --build`.

Sign-ups are off by default. Set `REGISTRATION_ENABLED=true` to allow them.

## Tests

```bash
npm test
```

Runs without a database or an API key. Covers the rubric and score bands,
evidence checking, recommendation ranking, signal caps, the skill matcher, match
advice validation, the analysis cache, and the HTTP routes (auth, ownership,
list endpoints, delete cascades, error envelope).

`npm run demo:fixture` rebuilds the demo data from the scoring code. CI fails if
the committed demo data no longer matches what the code produces.

`npm run benchmark:analysis` makes **paid** model calls to measure cost and
run-to-run score drift. It is never run by `npm test` or CI.

## API

OpenAPI spec: `docs/openapi.yaml`. Postman collection: `postman/`.

All responses use one envelope: `{ success, statusCode, message, data }` on
success and `{ success, statusCode, message, errors }` on failure.

## Known limits

- Resume text comes from the PDF text layer; scanned image-only PDFs extract
  nothing.
- Skill matching is text-based. It will not credit a skill described without its
  name ("built a pub/sub pipeline" is not "Kafka").
- Model calls run inside the request. A queue would be the next step for heavy
  traffic.
