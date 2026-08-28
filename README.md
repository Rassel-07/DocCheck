# DocuCheck

**An AI agent that extracts structured data from receipts and invoices — and tells you exactly when it isn't sure.**

DocuCheck reads messy financial documents (receipts, invoices) with a multimodal LLM, independently fact-checks the AI's own output against deterministic arithmetic rules, flags anything low-confidence or internally inconsistent, and routes only those fields to a human reviewer. It's built around one idea: **don't just extract data — know when the extraction is wrong.**

---

## Why this exists

Manually copying numbers from receipts and invoices into spreadsheets is slow and error-prone. An LLM can read them faster, but LLMs are frequently *confidently* wrong — a model will report high self-confidence on a total it got wrong just as often as one it got right. DocuCheck doesn't trust the model's own confidence score alone. It adds a separate, deterministic guardrail layer (does the math actually add up? is the date real?) that catches errors the model doesn't know it's making, and it measures its own accuracy against a labeled evaluation set instead of assuming it works.

---

## How it works

```
Upload (PDF/image)
      │
      ▼
File validation (real content check, not just extension)
      │
      ▼
Gemini API extraction → structured JSON + per-field confidence
      │
      ▼
Guardrails (independent arithmetic checks — line items sum to
subtotal, subtotal + tax = total, valid date, positive total)
      │
      ▼
Low-confidence OR guardrail-failed fields get flagged
      │
      ▼
Raw AI output stored in SQLite (unmodified)
      │
      ▼
Review UI — flagged fields highlighted, human corrects if needed
      │
      ▼
Confirm & Save → corrected version stored SEPARATELY from raw
AI output, so both are always available
      │
      ▼
(offline) eval_run.py — scores extraction accuracy against a
labeled test set of 15+ documents, produces report.md
```

The evaluation step is what makes this trustworthy rather than just plausible-looking: run against 15 labeled sample documents, the pipeline currently scores **93.3% document-level accuracy**, with the one genuine failure caught by both a low confidence score *and* a guardrail flag at the same time.

---

## Features

- **Multimodal extraction** — reads PDFs and images directly via the Gemini API, no OCR pipeline needed.
- **Independent guardrails** — arithmetic and format validation that doesn't rely on the model grading its own homework.
- **Confidence-based review routing** — only flagged fields need a human's attention, not the whole document.
- **Dual-storage audit trail** — raw AI output and human-corrected ground truth are stored separately, never overwritten.
- **Reproducible evaluation harness** — a labeled test set and scoring script, not just a demo that "looks like it works."
- **API-key authentication + strict file validation** on every backend route (content-based file type checks, not just extension matching).
- **Responsive UI** — usable on both desktop and mobile.

---

## Tech stack

| Layer | Choice | Why |
|---|---|---|
| Backend | FastAPI (Python) | Lightweight, async, auto-generated API docs |
| Frontend | React + Vite | Fast dev loop, no build-config overhead |
| Database | SQLite | Zero-config, single file, right-sized for this scale |
| Extraction | Gemini API (free tier) | Multimodal, structured JSON output, no cost at this usage |
| Auth | Static API key (`X-API-Key` header) | Simple, sufficient for a single-tenant demo |

---

## Getting started

### Prerequisites
- Python 3.10+
- Node.js 18+
- A free Gemini API key from [aistudio.google.com](https://aistudio.google.com) — no credit card required

### Backend

```bash
cd backend
python3 -m venv venv
source venv/bin/activate        # Windows: venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env            # then fill in your real values, see below
uvicorn app.main:app --reload --host 127.0.0.1 --port 8001
```

> **macOS note:** ports `5000` and `7000` are used by Apple's AirPlay Receiver by default and will silently conflict with a local server. If you see unexpected `403` responses with `Server: AirTunes` in the headers, switch ports rather than debugging your own code.

### Frontend

```bash
cd frontend
npm install
cp .env.example .env            # fill in your real values, see below
npm run dev
```

Open the printed local URL (typically `http://localhost:5173`).

---

## Environment variables

**`backend/.env`**

| Variable | Description |
|---|---|
| `GEMINI_API_KEY` | Your free Gemini API key |
| `GEMINI_MODEL` | Model name, e.g. `gemini-3.5-flash-lite` |
| `DOCUCHECK_API_KEY` | A secret you choose — protects every backend route |
| `ALLOWED_ORIGINS` | Comma-separated list of frontend origins allowed by CORS, e.g. `http://localhost:5173,https://your-deployed-frontend.vercel.app` |

**`frontend/.env`**

| Variable | Description |
|---|---|
| `VITE_API_BASE_URL` | URL of the running backend, e.g. `http://localhost:8001` |
| `VITE_DOCUCHECK_API_KEY` | Must match `DOCUCHECK_API_KEY` in the backend |

> Any `VITE_` variable is compiled into the browser-visible JavaScript bundle. Fine for a personal/demo deployment; a production version would need per-user auth instead of a shared static key.

---

## Running the evaluation

```bash
cd backend
python3 eval/eval_run.py
```

This runs every document in `backend/samples/` against the live extraction pipeline, compares each field to the hand-labeled ground truth in `backend/eval/labels.json`, and writes a fresh `backend/eval/report.md` with field-level accuracy and confidence-calibration stats.

---

## Security

- Every backend route requires a valid `X-API-Key` header.
- Uploaded files are validated by actual file content (magic bytes), not just filename/extension.
- Uploaded documents and the database are never served from a public/static path.
- No secrets are logged; extracted PII (amounts, account details) is never written to logs.
- `.env`, the SQLite database, and uploaded files are all git-ignored.

---

## Known limitations

- **Single-tenant** — there is currently no per-user login. Everyone with the API key sees the same shared document list. This was a deliberate scoping decision for a demo project, not an oversight; a production version would add user accounts and scope every query by user ID.
- **Free-tier hosting caveats** — the current Render deployment sleeps after inactivity and does not persist its disk across redeploys; treat the live demo as a showcase, not a durable store.

---

## Project structure

```
backend/
  app/
    main.py            # FastAPI app, routes, CORS
    auth.py             # API key verification
    config.py            # paths, settings
    database.py         # SQLite access
    models.py           # Pydantic schemas
    routes/extract.py     # extraction endpoint
    services/
      gemini_service.py   # Gemini API calls
      guardrails.py        # independent arithmetic validation
      file_validation.py    # content-based file type checks
  eval/
    eval_run.py          # evaluation harness
    labels.json          # ground-truth labels
    report.md            # latest evaluation report
  samples/               # labeled test documents
  tests/                 # unit tests (guardrails, etc.)
frontend/
  src/
    App.jsx              # main application
    App.css / index.css   # styling
```

---

## License

MIT
