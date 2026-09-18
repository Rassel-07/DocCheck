# DocuCheck

**An AI agent that extracts structured data from receipts and invoices — and tells you exactly when it isn't sure.**

DocuCheck reads messy financial documents (receipts, invoices) with a multimodal LLM, independently fact-checks the AI's own output against deterministic arithmetic rules, flags anything low-confidence or internally inconsistent, and routes only those fields to a human reviewer. It's built around one idea: **don't just extract data — know when the extraction is wrong.**

---

## 🎯 Why This Exists

Manually copying numbers from receipts and invoices into spreadsheets is slow and error-prone. An LLM can read them faster, but LLMs are frequently *confidently* wrong — a model will report high self-confidence on a total it got wrong just as often as one it got right. 

DocuCheck doesn't trust the model's own confidence score alone. It adds a separate, deterministic guardrail layer (does the math actually add up? is the date real?) that catches errors the model doesn't know it's making, and it measures its own accuracy against a labeled evaluation set instead of assuming it works.

---

## 🌟 Key Features

- **Multimodal AI Extraction**: Extracts vendor, transaction date, line items (descriptions, quantities, unit prices, amounts), subtotal, tax, total, and currency using Gemini with strict Pydantic JSON schemas.
- **Model Confidence Scoring**: Estimates per-field confidence (`0.0` to `1.0`). Any field `< 0.75` is automatically flagged for review.
- **5 Financial Math & Sanity Guardrails**:
  1. **Rule 1 (Line Items Sum)**: Line items sum must equal `subtotal` within 1% tolerance.
  2. **Rule 2 (Tax & Total Balance)**: `subtotal + tax` must equal `total` within 1% tolerance.
  3. **Rule 3 (Date Validation)**: Parses ISO-8601 and common formats; rejects future dates.
  4. **Rule 4 (Total Positivity)**: Ensures total is a positive non-zero number.
  5. **Rule 5 (Recognized Currency)**: Validates against ISO-4217 3-letter currency codes (USD, EUR, GBP, INR, etc.).
- **Interactive Split-Screen HITL Review**: Side-by-side view with original document preview (PDF/Image) on the left and flagged editable ledger form on the right.
- **Dual-Storage Audit Trail**: Raw AI extractions and human-verified ground truth are stored separately in SQLite.
- **Access Control & Tenancy (Anti-IDOR)**: Built-in user identity tagging (`X-User-Id` header) and SQLite database isolation to prevent cross-user data leakage.
- **Reproducible Evaluation Suite**: Labeled test set and scoring script (`eval_run.py`) measuring pipeline accuracy (currently **93.3%** document accuracy across 15 real-world samples).

---

## 🏛️ System Architecture & Data Flow

```
[ Browser / Client ]
       │
       │ 1. POST /extract (File bytes + X-API-Key + X-User-Id)
       ▼
[ FastAPI Backend (:8000) ]
       │
       ├─► 2. Magic Byte & Size Validation (file_validation.py)
       ├─► 3. Save Sanitized File to Disk (uploads/{uuid}_{name})
       ├─► 4. Google Gemini API (gemini-3.5-flash-lite)
       │      └─► Structured JSON Extraction + Confidence Scores
       ├─► 5. Deterministic Guardrails Engine (guardrails.py)
       │      └─► 5 Math & Format Rules Checks
       ├─► 6. SQLite Database (docucheck.db)
       │      └─► Store record with status ('clean' | 'needs_review') and owner_id
       ▼
[ Browser Review UI ]
       │
       ├─► 7. GET /extractions/{id}/file -> Document Preview
       ├─► 8. Human Verifies & Edits Flagged Fields
       └─► 9. POST /extractions/{id}/confirm -> Store Ground Truth
```

---

## 📁 Repository Structure

```
DocCheck/
├── README.md                      # Project documentation
├── .env.example                   # Root template for environment variables
├── .gitignore                     # Git ignore rules (includes !.env.example)
├── backend/
│   ├── app/
│   │   ├── main.py                # FastAPI app, routing, CORS, and error handlers
│   │   ├── auth.py                # API key verification & X-User-Id extraction
│   │   ├── config.py              # Environment configuration & path constants
│   │   ├── database.py            # SQLite schema, migrations, and CRUD operations
│   │   ├── models.py              # Pydantic schemas (line items, extraction, responses)
│   │   ├── routes/
│   │   │   └── extract.py         # /extract document endpoint
│   │   └── services/
│   │       ├── file_validation.py # Magic byte inspection, size limits, filename sanitization
│   │       ├── gemini_service.py  # Gemini SDK integration & OCR prompt
│   │       └── guardrails.py      # 5 financial math and validation rules
│   ├── eval/                      # Evaluation suite, ground truth labels & accuracy reports
│   ├── samples/                   # Sample test receipts and invoices (.png, .pdf)
│   ├── tests/
│   │   ├── test_guardrails.py     # Pytest unit tests for all 5 guardrail rules
│   │   └── test_api_access.py     # Pytest tests for auth and tenancy data isolation
│   ├── pytest.ini                 # Pytest configuration
│   ├── requirements.txt           # Python dependencies
│   └── test_extract.py            # CLI integration test script
└── frontend/
    ├── src/
    │   ├── App.jsx                # React UI (upload dropzone, ledger table, split review)
    │   ├── App.css                # Financial ledger design system
    │   ├── index.css              # Typography and base styling
    │   └── main.jsx               # React entry point
    ├── public/                    # SVG icons and favicon
    ├── package.json               # Frontend dependencies & scripts
    └── vite.config.js             # Vite configuration
```

---

## 🚀 Getting Started

### Prerequisites
- Python 3.10+
- Node.js 18+ and npm
- A Google Gemini API Key ([Google AI Studio](https://aistudio.google.com/))

### 1. Backend Setup

```bash
cd backend

# Create and activate virtual environment
python3 -m venv venv
source venv/bin/activate        # Windows: venv\Scripts\activate

# Install dependencies
pip install -r requirements.txt

# Configure environment variables
cp .env.example .env
```

Edit `backend/.env`:
```env
GEMINI_API_KEY=your_gemini_api_key_here
GEMINI_MODEL=gemini-3.5-flash-lite
DOCUCHECK_API_KEY=choose_a_secure_random_api_key
ALLOWED_ORIGINS=http://localhost:5173,http://127.0.0.1:5173
```

Start the backend server:
```bash
uvicorn app.main:app --reload --port 8000
```
Backend will be available at `http://localhost:8000`. Interactive Swagger API docs: `http://localhost:8000/docs`.

### 2. Frontend Setup

```bash
cd frontend

# Install npm packages
npm install

# Configure environment variables
cp .env.example .env
```

Edit `frontend/.env`:
```env
VITE_API_BASE_URL=http://localhost:8000
VITE_DOCUCHECK_API_KEY=same_secure_key_from_backend_env
```

Start the development server:
```bash
npm run dev
```
Open `http://localhost:5173` in your browser.

---

## 🧪 Testing & Evaluation

### Run Backend Unit & Integration Tests
```bash
cd backend
./venv/bin/pytest
```
Runs 21 automated test cases covering guardrail math rules, date validation, API key authentication, and multi-user data isolation.

### Run Extraction Accuracy Evaluation
```bash
cd backend
./venv/bin/python eval/eval_run.py
```
Evaluates all sample documents against ground-truth labels and updates `backend/eval/report.md`.

### Build Frontend for Production
```bash
cd frontend
npm run build
```

---

## 🔒 Security & Access Control

- **Authentication**: All endpoints require a valid `X-API-Key` matching `DOCUCHECK_API_KEY`.
- **Tenancy Data Isolation**: Requests pass an `X-User-Id` header (persisted in browser `localStorage`). Database queries and file downloads are strictly scoped by user ID, preventing IDOR data leakage.
- **Path Traversal Protection**: Uploads are saved with unique UUID prefixes, and file retrieval verifies paths remain strictly inside `backend/uploads/`.
- **Content-Based Magic Byte Validation**: Files are validated by actual binary headers (`%PDF`, PNG, JPEG), preventing spoofed extensions.

---

## 📄 License
MIT
