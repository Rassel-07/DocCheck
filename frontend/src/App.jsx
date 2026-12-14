import React, { useState, useEffect, useRef, useCallback, Component } from "react";
import Navbar from "./components/Navbar";
import WorkspaceOverview from "./components/WorkspaceOverview";
import DocumentLedger from "./components/DocumentLedger";
import ReviewWorkspace from "./components/ReviewWorkspace";
import Toast from "./components/Toast";
import "./App.css";

const API_BASE = import.meta.env.VITE_API_BASE_URL || "http://localhost:8000";
const DEFAULT_API_KEY = import.meta.env.VITE_DOCUCHECK_API_KEY || "";

function getOrCreateUserId() {
  try {
    let userId = localStorage.getItem("docucheck_user_id");
    if (!userId) {
      userId = "usr_" + Math.random().toString(36).substring(2, 11);
      localStorage.setItem("docucheck_user_id", userId);
    }
    return userId;
  } catch {
    return "default_user";
  }
}

function getInitialTheme() {
  try {
    const attr = document.documentElement.getAttribute("data-theme");
    if (attr === "dark" || attr === "light") return attr;
    const saved = localStorage.getItem("docucheck_theme");
    if (saved === "dark" || saved === "light") return saved;
    return window.matchMedia?.("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  } catch {
    return "light";
  }
}

function buildInitialForm(record) {
  const base = record.confirmed_data || record.extracted_data || {};
  return {
    vendor: base.vendor || "",
    date: base.date || "",
    subtotal: base.subtotal !== undefined && base.subtotal !== null ? base.subtotal : 0,
    tax: base.tax !== undefined && base.tax !== null ? base.tax : 0,
    total: base.total !== undefined && base.total !== null ? base.total : 0,
    currency: (base.currency || "USD").toUpperCase(),
    line_items: Array.isArray(base.line_items)
      ? base.line_items.map((item) => ({ ...item }))
      : [],
  };
}

class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error("DocuCheck UI ErrorBoundary caught an error:", error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="error-boundary-shell">
          <div className="card error-boundary-card">
            <h2 className="font-serif">Application Error Encountered</h2>
            <p className="section-subtitle">
              An unexpected rendering error occurred in DocuCheck.
            </p>
            <pre className="error-stack numeric-data">
              {this.state.error?.message || "Unknown error"}
            </pre>
            <button
              type="button"
              className="btn-primary"
              onClick={() => window.location.reload()}
            >
              Reload Workspace
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function DocuCheckApp() {
  const apiKey = DEFAULT_API_KEY;
  const [theme, setTheme] = useState(getInitialTheme);
  const [view, setView] = useState("list");
  const [backendStatus, setBackendStatus] = useState("checking");
  const [statusFilter, setStatusFilter] = useState("all");

  const [history, setHistory] = useState([]);
  const [queueRecords, setQueueRecords] = useState([]);
  const [activeRecord, setActiveRecord] = useState(null);
  const [formData, setFormData] = useState(null);
  const [initialFormSnapshot, setInitialFormSnapshot] = useState(null);

  const [loading, setLoading] = useState(false);
  const [extractionStage, setExtractionStage] = useState("");
  const [docLoading, setDocLoading] = useState(false);
  const [docBlobUrl, setDocBlobUrl] = useState(null);
  const [error, setError] = useState(null);
  const [toast, setToast] = useState(null);

  const fileInputRef = useRef(null);
  const blobUrlRef = useRef(null);
  const toastTimerRef = useRef(null);

  const showToast = useCallback((message, type = "success") => {
    setToast({ message, type });
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      setToast(null);
    }, 4500);
  }, []);

  const getAuthHeaders = useCallback(
    () => ({
      "X-API-Key": apiKey,
      "X-User-Id": getOrCreateUserId(),
    }),
    [apiKey]
  );

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    try {
      localStorage.setItem("docucheck_theme", theme);
    } catch {
      // ignore storage errors
    }
  }, [theme]);

  const checkHealth = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE}/health`);
      setBackendStatus(res.ok ? "online" : "offline");
    } catch {
      setBackendStatus("offline");
    }
  }, []);

  const fetchHistory = useCallback(async () => {
    if (!apiKey) {
      setError(
        "VITE_DOCUCHECK_API_KEY is missing in frontend/.env. Configure it to connect to the backend."
      );
      setBackendStatus("offline");
      return;
    }
    try {
      const res = await fetch(`${API_BASE}/extractions`, {
        headers: getAuthHeaders(),
      });
      if (res.ok) {
        const data = await res.json();
        setHistory(Array.isArray(data) ? data : []);
        setBackendStatus("online");
        setError(null);
      } else if (res.status === 401) {
        setBackendStatus("online");
        setError("Unauthorized: Invalid or missing API Key.");
      } else {
        setError(`Failed to load extractions: HTTP ${res.status}`);
      }
    } catch (e) {
      console.error("fetchHistory network error:", e);
      setBackendStatus("offline");
      setError(`Unable to reach DocuCheck backend at ${API_BASE}.`);
    }
  }, [apiKey, getAuthHeaders]);

  useEffect(() => {
    checkHealth();
    fetchHistory();
    return () => {
      if (blobUrlRef.current) URL.revokeObjectURL(blobUrlRef.current);
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, [checkHealth, fetchHistory]);

  const loadDocumentBlob = useCallback(
    async (recordId) => {
      setDocLoading(true);
      try {
        const res = await fetch(`${API_BASE}/extractions/${recordId}/file`, {
          headers: getAuthHeaders(),
        });
        if (res.ok) {
          const blob = await res.blob();
          if (blobUrlRef.current) URL.revokeObjectURL(blobUrlRef.current);
          const url = URL.createObjectURL(blob);
          blobUrlRef.current = url;
          setDocBlobUrl(url);
        } else {
          setDocBlobUrl(null);
        }
      } catch (e) {
        console.error("loadDocumentBlob error:", e);
        setDocBlobUrl(null);
      } finally {
        setDocLoading(false);
      }
    },
    [getAuthHeaders]
  );

  const openReviewScreen = useCallback(
    async (record, customQueue = null) => {
      const initial = buildInitialForm(record);
      setActiveRecord(record);
      setFormData(initial);
      setInitialFormSnapshot(JSON.stringify(initial));
      if (customQueue) {
        setQueueRecords(customQueue);
      } else {
        setQueueRecords((prev) => (prev.length > 0 ? prev : history));
      }
      setView("review");
      window.scrollTo({ top: 0, behavior: "smooth" });
      await loadDocumentBlob(record.id);
    },
    [history, loadDocumentBlob]
  );

  const handleFileSelected = async (file) => {
    setError(null);
    setLoading(true);
    setExtractionStage("Validating binary headers & file limits…");

    const stageTimer1 = setTimeout(() => {
      setExtractionStage("Parsing line items with Gemini multimodal OCR…");
    }, 900);
    const stageTimer2 = setTimeout(() => {
      setExtractionStage("Running 5 financial math & sanity guardrails…");
    }, 2400);

    const payload = new FormData();
    payload.append("file", file);

    try {
      const res = await fetch(`${API_BASE}/extract`, {
        method: "POST",
        headers: getAuthHeaders(),
        body: payload,
      });

      const result = await res.json();
      if (!res.ok) {
        throw new Error(result.detail || "Extraction failed");
      }

      await fetchHistory();
      await openReviewScreen(result, [result, ...history]);
      showToast(`Extracted "${result.filename}" — review the ledger below.`);
    } catch (err) {
      console.error("Extraction error:", err);
      setError(err.message || "Failed to extract document.");
      showToast(err.message || "Extraction failed", "error");
    } finally {
      clearTimeout(stageTimer1);
      clearTimeout(stageTimer2);
      setLoading(false);
      setExtractionStage("");
    }
  };

  const handleFieldChange = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const handleLineItemChange = (index, key, value) => {
    setFormData((prev) => {
      const updated = [...prev.line_items];
      updated[index] = { ...updated[index], [key]: value };
      if (key === "quantity" || key === "unit_price") {
        const qty = parseFloat(key === "quantity" ? value : updated[index].quantity) || 0;
        const price = parseFloat(key === "unit_price" ? value : updated[index].unit_price) || 0;
        updated[index].amount = parseFloat((qty * price).toFixed(2));
      }
      return { ...prev, line_items: updated };
    });
  };

  const handleAddLineItem = () => {
    setFormData((prev) => ({
      ...prev,
      line_items: [
        ...prev.line_items,
        { description: "New Item", quantity: 1, unit_price: 0, amount: 0 },
      ],
    }));
  };

  const handleRemoveLineItem = (index) => {
    setFormData((prev) => ({
      ...prev,
      line_items: prev.line_items.filter((_, idx) => idx !== index),
    }));
  };

  const handleResetForm = () => {
    if (!activeRecord) return;
    const initial = buildInitialForm(activeRecord);
    setFormData(initial);
    showToast("Reverted unsaved field edits.");
  };

  const handleConfirmAndSave = async () => {
    if (!activeRecord || !formData) return;
    setLoading(true);

    const payload = {
      vendor: formData.vendor,
      date: formData.date,
      subtotal: parseFloat(formData.subtotal) || 0,
      tax: parseFloat(formData.tax) || 0,
      total: parseFloat(formData.total) || 0,
      currency: (formData.currency || "USD").trim().toUpperCase(),
      line_items: formData.line_items.map((item) => ({
        description: item.description,
        quantity: parseFloat(item.quantity) || 0,
        unit_price: parseFloat(item.unit_price) || 0,
        amount: parseFloat(item.amount) || 0,
      })),
    };

    try {
      const res = await fetch(`${API_BASE}/extractions/${activeRecord.id}/confirm`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...getAuthHeaders(),
        },
        body: JSON.stringify(payload),
      });

      const updatedRecord = await res.json();
      if (!res.ok) throw new Error(updatedRecord.detail || "Confirmation failed");

      await fetchHistory();
      setView("list");
      showToast(`Confirmed & saved verified ground truth for "${activeRecord.filename}".`);
    } catch (err) {
      console.error("Confirmation error:", err);
      setError(err.message);
      showToast(err.message || "Failed to save confirmation", "error");
    } finally {
      setLoading(false);
    }
  };

  const reviewCount = history.filter(
    (r) =>
      r.status === "needs_review" ||
      (r.status !== "confirmed" && r.guardrail_flags && r.guardrail_flags.length > 0)
  ).length;

  const isDirty = formData && initialFormSnapshot
    ? JSON.stringify(formData) !== initialFormSnapshot
    : false;

  return (
    <div className="app-shell">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      <Navbar
        theme={theme}
        onToggleTheme={() => setTheme((t) => (t === "dark" ? "light" : "dark"))}
        backendStatus={backendStatus}
        view={view}
        onBackToList={() => setView("list")}
        totalCount={history.length}
        reviewCount={reviewCount}
      />

      <main id="main-content" className="main-shell">
        <Toast toast={toast} onDismiss={() => setToast(null)} />

        {!apiKey && (
          <div className="inline-alert inline-alert-error config-alert" role="alert">
            <span>
              <strong>Configuration Notice:</strong> <code>VITE_DOCUCHECK_API_KEY</code> is not set
              in <code>frontend/.env</code>.
            </span>
          </div>
        )}

        {view === "list" && (
          <div className="workspace-stack">
            <WorkspaceOverview
              history={history}
              activeStatusFilter={statusFilter}
              onSelectStatusFilter={setStatusFilter}
              fileInputRef={fileInputRef}
              onFileSelected={handleFileSelected}
              loading={loading}
              extractionStage={extractionStage}
              error={error}
              onDismissError={() => setError(null)}
            />

            <DocumentLedger
              history={history}
              statusFilter={statusFilter}
              onStatusFilterChange={setStatusFilter}
              onOpenReview={openReviewScreen}
              onExportSuccess={(count) =>
                showToast(`Exported ${count} ledger ${count === 1 ? "record" : "records"} to CSV.`)
              }
            />
          </div>
        )}

        {view === "review" && activeRecord && formData && (
          <ReviewWorkspace
            activeRecord={activeRecord}
            queueRecords={queueRecords}
            formData={formData}
            docBlobUrl={docBlobUrl}
            docLoading={docLoading}
            loading={loading}
            onBack={() => setView("list")}
            onSelectRecord={(rec) => openReviewScreen(rec, queueRecords)}
            onFieldChange={handleFieldChange}
            onLineItemChange={handleLineItemChange}
            onAddLineItem={handleAddLineItem}
            onRemoveLineItem={handleRemoveLineItem}
            onResetForm={handleResetForm}
            onConfirmAndSave={handleConfirmAndSave}
            isDirty={isDirty}
          />
        )}
      </main>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <DocuCheckApp />
    </ErrorBoundary>
  );
}
