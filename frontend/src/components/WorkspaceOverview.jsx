import React, { useState } from "react";
import {
  FileUp,
  AlertCircle,
  CheckCircle2,
  FileCheck2,
  Layers,
  Sparkles,
  ShieldAlert,
} from "lucide-react";

const MAX_BYTES = 10 * 1024 * 1024;
const ALLOWED_EXTS = [".pdf", ".png", ".jpg", ".jpeg"];

export default function WorkspaceOverview({
  history,
  activeStatusFilter,
  onSelectStatusFilter,
  fileInputRef,
  onFileSelected,
  loading,
  extractionStage,
  error,
  onDismissError,
}) {
  const [isDragging, setIsDragging] = useState(false);
  const [localValidationError, setLocalValidationError] = useState(null);

  const totalCount = history.length;
  const reviewCount = history.filter(
    (r) =>
      r.status === "needs_review" ||
      (r.status !== "confirmed" && r.guardrail_flags && r.guardrail_flags.length > 0)
  ).length;
  const cleanCount = history.filter(
    (r) => r.status === "clean" && (!r.guardrail_flags || r.guardrail_flags.length === 0)
  ).length;
  const confirmedCount = history.filter((r) => r.status === "confirmed").length;

  const validateAndDispatch = (file) => {
    setLocalValidationError(null);
    if (!file) return;
    const lowerName = (file.name || "").toLowerCase();
    const hasValidExt = ALLOWED_EXTS.some((ext) => lowerName.endsWith(ext));
    if (!hasValidExt) {
      setLocalValidationError("Unsupported file format. Please upload a PDF, PNG, or JPG document.");
      return;
    }
    if (file.size > MAX_BYTES) {
      setLocalValidationError("File exceeds the 10 MB upload limit.");
      return;
    }
    onFileSelected(file);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    if (loading) return;
    const file = e.dataTransfer?.files?.[0];
    if (file) validateAndDispatch(file);
  };

  const handleFileInput = (e) => {
    const file = e.target.files?.[0];
    if (file) validateAndDispatch(file);
    e.target.value = "";
  };

  const displayError = localValidationError || error;

  return (
    <section className="workspace-overview" aria-label="Workspace summary and document upload">
      <div className="overview-grid">
        {/* Left: Editorial Intro + Interactive KPI Strip */}
        <div className="overview-summary-col">
          <div className="overview-heading-block">
            <div className="eyebrow-badge">
              <Sparkles size={13} strokeWidth={2} aria-hidden="true" />
              <span>AI Extraction + 5 Deterministic Guardrails</span>
            </div>
            <h1 className="hero-title font-serif">
              Verify receipts &amp; invoices without blind trust.
            </h1>
            <p className="hero-subtitle">
              Every upload is parsed into structured line items, checked against arithmetic, date, and
              ISO-currency guardrails, and routed for human sign-off only when uncertain.
            </p>
          </div>

          <div className="kpi-grid" role="group" aria-label="Filter documents by status">
            <button
              type="button"
              className={`kpi-card ${activeStatusFilter === "all" ? "is-active" : ""}`}
              onClick={() => onSelectStatusFilter("all")}
            >
              <div className="kpi-top">
                <span className="kpi-label">All Records</span>
                <Layers size={15} strokeWidth={1.8} className="kpi-icon" aria-hidden="true" />
              </div>
              <div className="kpi-value numeric-data">{totalCount}</div>
              <div className="kpi-meta">Total uploaded</div>
            </button>

            <button
              type="button"
              className={`kpi-card kpi-review ${activeStatusFilter === "needs_review" ? "is-active" : ""}`}
              onClick={() => onSelectStatusFilter("needs_review")}
            >
              <div className="kpi-top">
                <span className="kpi-label">Needs Review</span>
                <ShieldAlert size={15} strokeWidth={1.8} className="kpi-icon" aria-hidden="true" />
              </div>
              <div className="kpi-value numeric-data">{reviewCount}</div>
              <div className="kpi-meta">Flagged or low conf.</div>
            </button>

            <button
              type="button"
              className={`kpi-card kpi-clean ${activeStatusFilter === "clean" ? "is-active" : ""}`}
              onClick={() => onSelectStatusFilter("clean")}
            >
              <div className="kpi-top">
                <span className="kpi-label">Auto-Clean</span>
                <FileCheck2 size={15} strokeWidth={1.8} className="kpi-icon" aria-hidden="true" />
              </div>
              <div className="kpi-value numeric-data">{cleanCount}</div>
              <div className="kpi-meta">Passed all 5 checks</div>
            </button>

            <button
              type="button"
              className={`kpi-card kpi-confirmed ${activeStatusFilter === "confirmed" ? "is-active" : ""}`}
              onClick={() => onSelectStatusFilter("confirmed")}
            >
              <div className="kpi-top">
                <span className="kpi-label">Confirmed</span>
                <CheckCircle2 size={15} strokeWidth={1.8} className="kpi-icon" aria-hidden="true" />
              </div>
              <div className="kpi-value numeric-data">{confirmedCount}</div>
              <div className="kpi-meta">Ground truth saved</div>
            </button>
          </div>
        </div>

        {/* Right: Upload Dropzone Card */}
        <div className="overview-upload-col">
          <div
            className={`dropzone-panel ${isDragging ? "is-dragging" : ""} ${loading ? "is-loading" : ""}`}
            onDragOver={(e) => {
              e.preventDefault();
              if (!loading) setIsDragging(true);
            }}
            onDragLeave={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget)) {
                setIsDragging(false);
              }
            }}
            onDrop={handleDrop}
            onClick={() => {
              if (!loading) fileInputRef.current?.click();
            }}
            onKeyDown={(e) => {
              if (!loading && (e.key === "Enter" || e.key === " ")) {
                e.preventDefault();
                fileInputRef.current?.click();
              }
            }}
            role="button"
            tabIndex={loading ? -1 : 0}
            aria-label="Upload receipt or invoice document"
          >
            <input
              ref={fileInputRef}
              id="file-upload-input"
              type="file"
              accept=".pdf,.jpg,.jpeg,.png"
              onChange={handleFileInput}
              className="sr-only"
            />

            {loading ? (
              <div className="dropzone-loading">
                <div className="spinner-ring" aria-hidden="true" />
                <div className="loading-copy">
                  <p className="loading-title">Analyzing financial document…</p>
                  <p className="loading-stage">{extractionStage || "Extracting line items & checking guardrails"}</p>
                </div>
                <div className="stage-pills" aria-hidden="true">
                  <span className="stage-pill is-done">1. File Check</span>
                  <span className="stage-pill is-active">2. Gemini OCR</span>
                  <span className="stage-pill">3. Guardrails</span>
                </div>
              </div>
            ) : (
              <div className="dropzone-idle">
                <div className="dropzone-icon-box" aria-hidden="true">
                  <FileUp size={24} strokeWidth={1.75} />
                </div>
                <div className="dropzone-copy">
                  <h2 className="dropzone-title">Drop receipt or invoice here</h2>
                  <p className="dropzone-subtitle">
                    or click to browse from your device. Opens immediately in split-screen review.
                  </p>
                </div>
                <div className="dropzone-footer">
                  <div className="format-chips" aria-label="Supported formats">
                    <span className="format-chip">PDF</span>
                    <span className="format-chip">PNG</span>
                    <span className="format-chip">JPG</span>
                    <span className="format-chip muted">Max 10 MB</span>
                  </div>
                  <button
                    type="button"
                    className="btn-primary"
                    onClick={(e) => {
                      e.stopPropagation();
                      fileInputRef.current?.click();
                    }}
                  >
                    Select Document
                  </button>
                </div>
              </div>
            )}
          </div>

          {displayError && (
            <div className="inline-alert inline-alert-error" role="alert">
              <AlertCircle size={16} strokeWidth={2} aria-hidden="true" />
              <span>{displayError}</span>
              {(localValidationError || onDismissError) && (
                <button
                  type="button"
                  className="inline-alert-dismiss"
                  onClick={() => {
                    setLocalValidationError(null);
                    onDismissError?.();
                  }}
                  aria-label="Dismiss error"
                >
                  Dismiss
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
