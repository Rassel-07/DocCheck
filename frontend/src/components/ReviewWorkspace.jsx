import React, { useMemo, useState, useEffect } from "react";
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  ZoomIn,
  ZoomOut,
  RotateCw,
  Maximize2,
  Minimize2,
  Plus,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  ShieldCheck,
  ShieldAlert,
  RotateCcw,
  Sparkles,
  FileText,
  Sliders,
  ExternalLink,
} from "lucide-react";
import { evaluateLiveGuardrails, formatMoney } from "../utils/guardrails";

function ConfidenceChip({ score }) {
  if (score === undefined || score === null) return null;
  const pct = Math.round(score * 100);
  const tier = pct >= 85 ? "high" : pct >= 75 ? "mid" : "low";
  return (
    <span
      className={`field-conf-chip is-${tier} numeric-data`}
      title={`AI extraction confidence: ${pct}%`}
    >
      {pct < 75 ? `Low ${pct}%` : `${pct}%`}
    </span>
  );
}

function EditorField({
  id,
  label,
  value,
  onChange,
  type = "text",
  step,
  placeholder,
  mono = false,
  confidence,
  issueMessage,
  quickFix,
}) {
  const isLowConf = confidence !== undefined && confidence < 0.75;
  const hasIssue = Boolean(issueMessage) || isLowConf;

  return (
    <div className={`editor-field ${hasIssue ? "has-warning" : ""}`}>
      <div className="editor-field-header">
        <label htmlFor={id} className="editor-label">
          {label}
        </label>
        <div className="editor-field-meta">
          {quickFix && (
            <button
              type="button"
              className="quick-reconcile-btn"
              onClick={quickFix.onApply}
              title={quickFix.title}
            >
              <Sparkles size={11} strokeWidth={2.2} aria-hidden="true" />
              <span>{quickFix.label}</span>
            </button>
          )}
          <ConfidenceChip score={confidence} />
        </div>
      </div>

      <input
        id={id}
        type={type}
        step={step}
        placeholder={placeholder}
        className={`editor-input ${mono ? "numeric-data" : ""}`}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />

      {issueMessage && (
        <p className="field-issue-msg" role="alert">
          <AlertTriangle size={12} strokeWidth={2.2} aria-hidden="true" />
          <span>{issueMessage}</span>
        </p>
      )}
    </div>
  );
}

export default function ReviewWorkspace({
  activeRecord,
  queueRecords,
  formData,
  docBlobUrl,
  docLoading,
  loading,
  onBack,
  onSelectRecord,
  onFieldChange,
  onLineItemChange,
  onAddLineItem,
  onRemoveLineItem,
  onResetForm,
  onConfirmAndSave,
  isDirty,
}) {
  // Mobile/Tablet active panel ("form" | "document")
  const [mobileTab, setMobileTab] = useState("form");
  // Image inspector transforms
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [showAllRules, setShowAllRules] = useState(true);

  // Reset zoom/rotation when switching documents
  useEffect(() => {
    setZoom(1);
    setRotation(0);
    setLightboxOpen(false);
  }, [activeRecord?.id]);

  // Close lightbox on Escape
  useEffect(() => {
    if (!lightboxOpen) return;
    const onKey = (e) => {
      if (e.key === "Escape") setLightboxOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [lightboxOpen]);

  const liveAudit = useMemo(() => evaluateLiveGuardrails(formData), [formData]);

  const isPdf = (activeRecord?.filename || "").toLowerCase().endsWith(".pdf");

  const currentIdx = queueRecords.findIndex((r) => r.id === activeRecord.id);
  const prevRecord = currentIdx > 0 ? queueRecords[currentIdx - 1] : null;
  const nextRecord =
    currentIdx >= 0 && currentIdx < queueRecords.length - 1
      ? queueRecords[currentIdx + 1]
      : null;

  const confidenceMap = activeRecord?.extracted_data?.confidence || {};

  // Map live failing rules to specific form fields
  const getFieldIssue = (fieldName) => {
    const liveRule = liveAudit.failingRules.find((r) => r.field === fieldName);
    if (liveRule) return liveRule.detail;
    const conf = confidenceMap[fieldName];
    if (conf !== undefined && conf < 0.75) {
      return `AI confidence is ${Math.round(conf * 100)}% — verify against original document`;
    }
    return null;
  };

  const rule1 = liveAudit.rules.find((r) => r.id === "line_items");
  const rule2 = liveAudit.rules.find((r) => r.id === "subtotal_tax");

  const subtotalQuickFix =
    rule1 && !rule1.passed && rule1.suggestedValue !== null
      ? {
          label: `Sync ${rule1.suggestedValue.toFixed(2)}`,
          title: `Set subtotal to sum of line items (${rule1.suggestedValue.toFixed(2)})`,
          onApply: () => onFieldChange("subtotal", rule1.suggestedValue.toFixed(2)),
        }
      : null;

  const totalQuickFix =
    rule2 && !rule2.passed
      ? {
          label: `Set ${rule2.suggestedValue.toFixed(2)}`,
          title: `Set total to subtotal + tax (${rule2.suggestedValue.toFixed(2)})`,
          onApply: () => onFieldChange("total", rule2.suggestedValue.toFixed(2)),
        }
      : null;

  const zoomPercent = Math.round(zoom * 100);

  return (
    <section className="review-workspace" aria-label="Document verification workspace">
      {/* Review Top Bar */}
      <div className="review-topbar">
        <div className="review-topbar-left">
          <button type="button" className="btn-secondary btn-sm" onClick={onBack}>
            <ArrowLeft size={15} strokeWidth={2} aria-hidden="true" />
            <span>Back to Ledger</span>
          </button>

          <div className="review-doc-meta">
            <span className="review-filename numeric-data">{activeRecord.filename}</span>
            <span
              className={`status-badge ${
                activeRecord.status === "confirmed"
                  ? "badge-confirmed"
                  : liveAudit.allPassed
                  ? "badge-clean"
                  : "badge-review"
              }`}
            >
              {activeRecord.status === "confirmed"
                ? "Confirmed"
                : liveAudit.allPassed
                ? "Ready to Confirm"
                : `${liveAudit.failingRules.length} Flag${liveAudit.failingRules.length > 1 ? "s" : ""}`}
            </span>
          </div>
        </div>

        <div className="review-topbar-right">
          {queueRecords.length > 1 && (
            <div className="queue-nav" aria-label="Document queue navigation">
              <button
                type="button"
                className="btn-icon btn-sm"
                onClick={() => prevRecord && onSelectRecord(prevRecord)}
                disabled={!prevRecord}
                aria-label="Previous document"
                title="Previous document"
              >
                <ChevronLeft size={16} strokeWidth={2} aria-hidden="true" />
              </button>
              <span className="queue-counter numeric-data">
                {currentIdx + 1} / {queueRecords.length}
              </span>
              <button
                type="button"
                className="btn-icon btn-sm"
                onClick={() => nextRecord && onSelectRecord(nextRecord)}
                disabled={!nextRecord}
                aria-label="Next document"
                title="Next document"
              >
                <ChevronRight size={16} strokeWidth={2} aria-hidden="true" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Mobile / Tablet Pane Switcher (< 1024px) */}
      <div className="mobile-pane-switcher" role="tablist" aria-label="Review panel view">
        <button
          type="button"
          role="tab"
          aria-selected={mobileTab === "form"}
          className={`pane-switch-btn ${mobileTab === "form" ? "is-active" : ""}`}
          onClick={() => setMobileTab("form")}
        >
          <Sliders size={15} strokeWidth={2} aria-hidden="true" />
          <span>Fields &amp; Audit</span>
          {!liveAudit.allPassed && (
            <span className="pane-badge-warn numeric-data">{liveAudit.failingRules.length}</span>
          )}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mobileTab === "document"}
          className={`pane-switch-btn ${mobileTab === "document" ? "is-active" : ""}`}
          onClick={() => setMobileTab("document")}
        >
          <FileText size={15} strokeWidth={2} aria-hidden="true" />
          <span>Original Document</span>
        </button>
      </div>

      {/* Split Workspace */}
      <div className="split-workspace">
        {/* Left Pane: Document Inspector */}
        <div className={`card inspector-pane ${mobileTab === "document" ? "is-mobile-visible" : ""}`}>
          <div className="pane-header">
            <div className="pane-title-row">
              <h2 className="pane-title">Original Document</h2>
              <span className="format-chip numeric-data">{isPdf ? "PDF" : "IMAGE"}</span>
            </div>

            {!isPdf && docBlobUrl && (
              <div className="inspector-controls" role="toolbar" aria-label="Document zoom and rotation controls">
                <button
                  type="button"
                  className="btn-icon-xs"
                  onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.2).toFixed(2))))}
                  aria-label="Zoom out"
                  title="Zoom out"
                >
                  <ZoomOut size={15} strokeWidth={1.9} />
                </button>
                <span className="zoom-readout numeric-data">{zoomPercent}%</span>
                <button
                  type="button"
                  className="btn-icon-xs"
                  onClick={() => setZoom((z) => Math.min(2.6, Number((z + 0.2).toFixed(2))))}
                  aria-label="Zoom in"
                  title="Zoom in"
                >
                  <ZoomIn size={15} strokeWidth={1.9} />
                </button>
                <button
                  type="button"
                  className="btn-icon-xs"
                  onClick={() => setRotation((r) => (r + 90) % 360)}
                  aria-label="Rotate 90 degrees"
                  title="Rotate 90°"
                >
                  <RotateCw size={15} strokeWidth={1.9} />
                </button>
                <button
                  type="button"
                  className="btn-icon-xs"
                  onClick={() => {
                    setZoom(1);
                    setRotation(0);
                  }}
                  aria-label="Reset view"
                  title="Reset view"
                >
                  <RotateCcw size={14} strokeWidth={1.9} />
                </button>
                <button
                  type="button"
                  className="btn-icon-xs"
                  onClick={() => setLightboxOpen(true)}
                  aria-label="Open fullscreen document"
                  title="Fullscreen preview"
                >
                  <Maximize2 size={14} strokeWidth={1.9} />
                </button>
              </div>
            )}

            {isPdf && docBlobUrl && (
              <a
                href={docBlobUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-secondary btn-xs"
              >
                <ExternalLink size={13} strokeWidth={2} aria-hidden="true" />
                <span>Open PDF</span>
              </a>
            )}
          </div>

          <div className="viewer-well">
            {docLoading ? (
              <div className="viewer-loading">
                <div className="spinner-ring" aria-hidden="true" />
                <p>Loading source document…</p>
              </div>
            ) : !docBlobUrl ? (
              <div className="viewer-loading">
                <p>Document preview unavailable.</p>
              </div>
            ) : isPdf ? (
              <iframe
                src={docBlobUrl}
                title={`PDF preview of ${activeRecord.filename}`}
                className="pdf-frame"
              />
            ) : (
              <div className="image-stage">
                <img
                  src={docBlobUrl}
                  alt={`Scanned receipt or invoice: ${activeRecord.filename}`}
                  className="inspected-image"
                  style={{
                    transform: `scale(${zoom}) rotate(${rotation}deg)`,
                  }}
                />
              </div>
            )}
          </div>
        </div>

        {/* Right Pane: Live Guardrail Audit & Editable Ledger Form */}
        <div className={`card editor-pane ${mobileTab === "form" ? "is-mobile-visible" : ""}`}>
          <div className="pane-header">
            <div>
              <h2 className="pane-title">Extracted Ledger Data</h2>
              <p className="pane-subtitle">
                5 arithmetic &amp; format guardrails evaluate live as you edit.
              </p>
            </div>
            {isDirty && (
              <button
                type="button"
                className="btn-ghost btn-xs"
                onClick={onResetForm}
                title="Revert edits to initial values"
              >
                <RotateCcw size={13} strokeWidth={2} aria-hidden="true" />
                <span>Reset</span>
              </button>
            )}
          </div>

          {/* Live 5-Rule Guardrail Audit Panel */}
          <div
            className={`guardrail-audit-box ${liveAudit.allPassed ? "is-passing" : "is-failing"}`}
          >
            <button
              type="button"
              className="guardrail-audit-toggle"
              onClick={() => setShowAllRules((v) => !v)}
              aria-expanded={showAllRules}
            >
              <div className="guardrail-audit-title">
                {liveAudit.allPassed ? (
                  <ShieldCheck size={18} strokeWidth={2} aria-hidden="true" />
                ) : (
                  <ShieldAlert size={18} strokeWidth={2} aria-hidden="true" />
                )}
                <span>
                  {liveAudit.allPassed
                    ? "All 5 Financial Guardrails Passing"
                    : `${liveAudit.failingRules.length} Guardrail Check${
                        liveAudit.failingRules.length > 1 ? "s" : ""
                      } Failing`}
                </span>
              </div>
              <span className="guardrail-toggle-hint">
                {showAllRules ? "Hide checks" : "Show 5 checks"}
              </span>
            </button>

            {showAllRules && (
              <ul className="guardrail-rules-list">
                {liveAudit.rules.map((rule) => (
                  <li key={rule.id} className={`guardrail-rule-item ${rule.passed ? "is-pass" : "is-fail"}`}>
                    <span className="rule-status-icon" aria-hidden="true">
                      {rule.passed ? (
                        <CheckCircle2 size={14} strokeWidth={2.2} />
                      ) : (
                        <AlertTriangle size={14} strokeWidth={2.2} />
                      )}
                    </span>
                    <div className="rule-copy">
                      <span className="rule-name">{rule.label}</span>
                      <span className="rule-detail numeric-data">{rule.detail}</span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Core Financial Fields */}
          <div className="editor-fields-grid">
            <EditorField
              id="field-vendor"
              label="Vendor / Merchant"
              value={formData.vendor}
              onChange={(v) => onFieldChange("vendor", v)}
              confidence={confidenceMap.vendor}
              issueMessage={getFieldIssue("vendor")}
              placeholder="Merchant name"
            />
            <EditorField
              id="field-date"
              label="Transaction Date"
              value={formData.date}
              onChange={(v) => onFieldChange("date", v)}
              confidence={confidenceMap.date}
              issueMessage={getFieldIssue("date")}
              placeholder="YYYY-MM-DD"
              mono
            />
            <EditorField
              id="field-currency"
              label="Currency (ISO-4217)"
              value={formData.currency}
              onChange={(v) => onFieldChange("currency", v.toUpperCase())}
              confidence={confidenceMap.currency}
              issueMessage={getFieldIssue("currency")}
              placeholder="USD"
              mono
            />
            <EditorField
              id="field-subtotal"
              label="Subtotal"
              type="number"
              step="0.01"
              value={formData.subtotal}
              onChange={(v) => onFieldChange("subtotal", v)}
              confidence={confidenceMap.subtotal}
              issueMessage={getFieldIssue("subtotal")}
              quickFix={subtotalQuickFix}
              mono
            />
            <EditorField
              id="field-tax"
              label="Tax / VAT"
              type="number"
              step="0.01"
              value={formData.tax}
              onChange={(v) => onFieldChange("tax", v)}
              confidence={confidenceMap.tax}
              issueMessage={getFieldIssue("tax")}
              mono
            />
            <EditorField
              id="field-total"
              label="Final Total"
              type="number"
              step="0.01"
              value={formData.total}
              onChange={(v) => onFieldChange("total", v)}
              confidence={confidenceMap.total}
              issueMessage={getFieldIssue("total")}
              quickFix={totalQuickFix}
              mono
            />
          </div>

          {/* Line Items Breakdown */}
          <div className="line-items-block">
            <div className="line-items-header">
              <div className="line-items-title-wrap">
                <h3>Line Items</h3>
                <span className="line-items-sum-pill numeric-data">
                  Sum: {formatMoney(formData.currency, liveAudit.lineSum)}
                </span>
              </div>
              <button
                type="button"
                className="btn-secondary btn-xs"
                onClick={onAddLineItem}
              >
                <Plus size={14} strokeWidth={2} aria-hidden="true" />
                <span>Add Item</span>
              </button>
            </div>

            {formData.line_items.length === 0 ? (
              <div className="line-items-empty">
                No line items extracted. Click <strong>Add Item</strong> if you want to itemize this
                document.
              </div>
            ) : (
              <>
                {/* Desktop Editable Table */}
                <div className="desktop-items-table-wrap">
                  <table className="items-edit-table">
                    <thead>
                      <tr>
                        <th>Description</th>
                        <th className="text-right" style={{ width: "80px" }}>Qty</th>
                        <th className="text-right" style={{ width: "108px" }}>Unit Price</th>
                        <th className="text-right" style={{ width: "108px" }}>Amount</th>
                        <th style={{ width: "44px" }} aria-label="Remove item" />
                      </tr>
                    </thead>
                    <tbody>
                      {formData.line_items.map((item, idx) => (
                        <tr key={idx}>
                          <td>
                            <input
                              type="text"
                              className="table-input"
                              value={item.description}
                              onChange={(e) => onLineItemChange(idx, "description", e.target.value)}
                              aria-label={`Item ${idx + 1} description`}
                            />
                          </td>
                          <td>
                            <input
                              type="number"
                              step="any"
                              className="table-input numeric-data text-right"
                              value={item.quantity}
                              onChange={(e) => onLineItemChange(idx, "quantity", e.target.value)}
                              aria-label={`Item ${idx + 1} quantity`}
                            />
                          </td>
                          <td>
                            <input
                              type="number"
                              step="0.01"
                              className="table-input numeric-data text-right"
                              value={item.unit_price}
                              onChange={(e) => onLineItemChange(idx, "unit_price", e.target.value)}
                              aria-label={`Item ${idx + 1} unit price`}
                            />
                          </td>
                          <td>
                            <input
                              type="number"
                              step="0.01"
                              className="table-input numeric-data text-right"
                              value={item.amount}
                              onChange={(e) => onLineItemChange(idx, "amount", e.target.value)}
                              aria-label={`Item ${idx + 1} amount`}
                            />
                          </td>
                          <td className="text-center">
                            <button
                              type="button"
                              className="btn-delete-row"
                              onClick={() => onRemoveLineItem(idx)}
                              aria-label={`Remove line item ${idx + 1}`}
                              title="Remove line item"
                            >
                              <Trash2 size={15} strokeWidth={1.8} />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Stacked Item Cards (< 640px) */}
                <div className="mobile-items-list">
                  {formData.line_items.map((item, idx) => (
                    <div className="mobile-item-card" key={idx}>
                      <div className="mobile-item-top">
                        <input
                          type="text"
                          className="table-input"
                          value={item.description}
                          placeholder="Item description"
                          onChange={(e) => onLineItemChange(idx, "description", e.target.value)}
                          aria-label={`Item ${idx + 1} description`}
                        />
                        <button
                          type="button"
                          className="btn-delete-row"
                          onClick={() => onRemoveLineItem(idx)}
                          aria-label={`Remove line item ${idx + 1}`}
                        >
                          <Trash2 size={15} strokeWidth={1.8} />
                        </button>
                      </div>
                      <div className="mobile-item-numbers">
                        <label className="mobile-num-field">
                          <span>Qty</span>
                          <input
                            type="number"
                            step="any"
                            className="table-input numeric-data"
                            value={item.quantity}
                            onChange={(e) => onLineItemChange(idx, "quantity", e.target.value)}
                          />
                        </label>
                        <label className="mobile-num-field">
                          <span>Unit Price</span>
                          <input
                            type="number"
                            step="0.01"
                            className="table-input numeric-data"
                            value={item.unit_price}
                            onChange={(e) => onLineItemChange(idx, "unit_price", e.target.value)}
                          />
                        </label>
                        <label className="mobile-num-field">
                          <span>Amount</span>
                          <input
                            type="number"
                            step="0.01"
                            className="table-input numeric-data"
                            value={item.amount}
                            onChange={(e) => onLineItemChange(idx, "amount", e.target.value)}
                          />
                        </label>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>

          {/* Sticky Confirm Action Bar */}
          <div className="editor-action-footer">
            <div className="footer-audit-summary">
              {liveAudit.allPassed ? (
                <span className="audit-ok-text">
                  <CheckCircle2 size={15} strokeWidth={2.2} aria-hidden="true" />
                  <span>Math &amp; format verified</span>
                </span>
              ) : (
                <span className="audit-warn-text">
                  <AlertTriangle size={15} strokeWidth={2.2} aria-hidden="true" />
                  <span>{liveAudit.failingRules.length} check(s) still flagged</span>
                </span>
              )}
              {activeRecord.confirmed_at && (
                <span className="confirmed-timestamp numeric-data">
                  Saved {activeRecord.confirmed_at}
                </span>
              )}
            </div>

            <button
              type="button"
              className="btn-primary btn-confirm-ground-truth"
              onClick={onConfirmAndSave}
              disabled={loading}
            >
              {loading ? "Saving Ground Truth…" : "Confirm & Save Ground Truth"}
            </button>
          </div>
        </div>
      </div>

      {/* Fullscreen Image Lightbox */}
      {lightboxOpen && !isPdf && docBlobUrl && (
        <div
          className="lightbox-overlay"
          role="dialog"
          aria-modal="true"
          aria-label="Fullscreen document preview"
          onClick={() => setLightboxOpen(false)}
        >
          <div className="lightbox-toolbar" onClick={(e) => e.stopPropagation()}>
            <span className="lightbox-filename numeric-data">{activeRecord.filename}</span>
            <div className="lightbox-actions">
              <button
                type="button"
                className="btn-icon-xs"
                onClick={() => setRotation((r) => (r + 90) % 360)}
                aria-label="Rotate image"
              >
                <RotateCw size={16} />
              </button>
              <button
                type="button"
                className="btn-icon-xs"
                onClick={() => setLightboxOpen(false)}
                aria-label="Close fullscreen preview"
              >
                <Minimize2 size={16} />
              </button>
            </div>
          </div>
          <div className="lightbox-body" onClick={(e) => e.stopPropagation()}>
            <img
              src={docBlobUrl}
              alt={`Fullscreen view of ${activeRecord.filename}`}
              style={{ transform: `rotate(${rotation}deg)` }}
            />
          </div>
        </div>
      )}
    </section>
  );
}
