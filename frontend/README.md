# DocuCheck — Frontend Application

This directory contains the user interface for DocuCheck, built with React 19 and Vite.

---

## Architecture Overview

The frontend is structured around a two-phase human-in-the-loop (HITL) workflow:

1. **Document Upload & Ledger View (`view === "list"`):**
   - Drag-and-drop file upload zone supporting PDF, PNG, and JPG documents up to 10MB.
   - Real-time status notifications and loading spinners during Gemini extraction.
   - Dual-responsive ledger: tabular data grid for desktop viewports (`>= 768px`) and stacked financial cards for mobile viewports (`< 768px`).
   - Color-coded status badges: `Clean` (green), `Needs Review` (amber), and `Confirmed` (navy).

2. **Split-Screen Verification & Review View (`view === "review"`):**
   - **Left Column:** In-browser document viewer rendering original uploaded receipt or invoice (PDF via embedded viewer, images via authenticated Blob URL).
   - **Right Column:** Editable extracted form fields with automatic highlight tags for values flagged by guardrails or low model confidence scores (`< 0.75`).
   - **Line Items Breakdown:** Dynamic table allowing additions, removals, and inline quantity/unit price recalculation.
   - **Confirm & Save:** Commits verified ground-truth values back to the backend database.

---

## Security & Resilience

- **Error Boundary:** Top-level React `ErrorBoundary` component wraps the entire UI to prevent catastrophic white-screen crashes if unhandled rendering exceptions occur.
- **Tenancy Tagging:** Automatically persists a random user session token in `localStorage` under `docucheck_user_id` and attaches it via the `X-User-Id` request header to enforce data isolation.
- **Zero Hardcoded Secrets:** API key must be supplied via `VITE_DOCUCHECK_API_KEY` in `frontend/.env`. A graceful configuration banner is displayed if missing.

---

## Local Development

```bash
# Install dependencies
npm install

# Start Vite HMR dev server
npm run dev

# Lint code with Oxlint
npm run lint

# Build production bundle
npm run build
```
