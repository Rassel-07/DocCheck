import React, { useMemo, useState } from "react";
import {
  Search,
  Download,
  X,
  ArrowUpDown,
  ChevronRight,
  FileText,
  Image as ImageIcon,
  ShieldAlert,
  CheckCircle2,
  FileCheck2,
  SlidersHorizontal,
} from "lucide-react";
import { formatMoney, getAverageConfidence } from "../utils/guardrails";
import { exportLedgerCsv } from "../utils/exportCsv";

function getEffectiveStatus(record) {
  if (record.status === "confirmed") return "confirmed";
  if (
    record.status === "needs_review" ||
    (record.guardrail_flags && record.guardrail_flags.length > 0)
  ) {
    return "needs_review";
  }
  return "clean";
}

function StatusBadge({ record }) {
  const status = getEffectiveStatus(record);
  if (status === "confirmed") {
    return (
      <span className="status-badge badge-confirmed">
        <CheckCircle2 size={13} strokeWidth={2.2} aria-hidden="true" />
        <span>Confirmed</span>
      </span>
    );
  }
  if (status === "needs_review") {
    return (
      <span className="status-badge badge-review">
        <ShieldAlert size={13} strokeWidth={2.2} aria-hidden="true" />
        <span>Needs Review</span>
      </span>
    );
  }
  return (
    <span className="status-badge badge-clean">
      <FileCheck2 size={13} strokeWidth={2.2} aria-hidden="true" />
      <span>Clean</span>
    </span>
  );
}

function ConfidenceMeter({ score }) {
  if (score === null || score === undefined) return <span className="text-muted">—</span>;
  const level = score >= 85 ? "high" : score >= 75 ? "mid" : "low";
  return (
    <div className={`confidence-pill is-${level}`} title={`Average AI field confidence: ${score}%`}>
      <span className="confidence-bar-track" aria-hidden="true">
        <span className="confidence-bar-fill" style={{ width: `${score}%` }} />
      </span>
      <span className="numeric-data">{score}%</span>
    </div>
  );
}

export default function DocumentLedger({
  history,
  statusFilter,
  onStatusFilterChange,
  onOpenReview,
  onExportSuccess,
}) {
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState("newest");

  const counts = useMemo(() => {
    const c = { all: history.length, needs_review: 0, clean: 0, confirmed: 0 };
    history.forEach((rec) => {
      c[getEffectiveStatus(rec)] += 1;
    });
    return c;
  }, [history]);

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = history.filter((rec) => {
      const status = getEffectiveStatus(rec);
      if (statusFilter !== "all" && status !== statusFilter) return false;
      if (!q) return true;
      const data = rec.confirmed_data || rec.extracted_data || {};
      return (
        (rec.filename || "").toLowerCase().includes(q) ||
        (data.vendor || "").toLowerCase().includes(q) ||
        (data.date || "").toLowerCase().includes(q) ||
        (data.currency || "").toLowerCase().includes(q)
      );
    });

    const sorted = [...list];
    sorted.sort((a, b) => {
      const da = a.confirmed_data || a.extracted_data || {};
      const db = b.confirmed_data || b.extracted_data || {};
      if (sortBy === "total_desc") {
        return (Number(db.total) || 0) - (Number(da.total) || 0);
      }
      if (sortBy === "date_desc") {
        return (db.date || "").localeCompare(da.date || "");
      }
      if (sortBy === "vendor_asc") {
        return (da.vendor || "").localeCompare(db.vendor || "");
      }
      // newest first by id
      return (b.id || 0) - (a.id || 0);
    });
    return sorted;
  }, [history, statusFilter, searchQuery, sortBy]);

  const handleExport = () => {
    if (filteredRecords.length === 0) return;
    exportLedgerCsv(filteredRecords);
    onExportSuccess?.(filteredRecords.length);
  };

  const filterTabs = [
    { key: "all", label: "All", count: counts.all },
    { key: "needs_review", label: "Needs Review", count: counts.needs_review },
    { key: "clean", label: "Clean", count: counts.clean },
    { key: "confirmed", label: "Confirmed", count: counts.confirmed },
  ];

  return (
    <section className="ledger-section card" aria-label="Processed documents ledger">
      <div className="ledger-header">
        <div className="ledger-title-group">
          <h2 className="section-title">Verification Ledger</h2>
          <p className="section-subtitle">
            Inspect extracted totals, resolve guardrail alerts, and save verified ground truth.
          </p>
        </div>

        <div className="ledger-header-actions">
          <button
            type="button"
            className="btn-secondary btn-sm"
            onClick={handleExport}
            disabled={filteredRecords.length === 0}
            title="Export visible ledger records to CSV"
          >
            <Download size={15} strokeWidth={1.9} aria-hidden="true" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* Filter & Search Toolbar */}
      <div className="ledger-toolbar">
        <div className="filter-tabs" role="tablist" aria-label="Filter documents by verification status">
          {filterTabs.map((tab) => (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={statusFilter === tab.key}
              className={`filter-tab ${statusFilter === tab.key ? "is-active" : ""}`}
              onClick={() => onStatusFilterChange(tab.key)}
            >
              <span>{tab.label}</span>
              <span className="filter-tab-count numeric-data">{tab.count}</span>
            </button>
          ))}
        </div>

        <div className="toolbar-controls">
          <div className="search-input-wrap">
            <Search size={15} strokeWidth={1.9} className="search-icon" aria-hidden="true" />
            <input
              type="search"
              className="search-input"
              placeholder="Search vendor, file, currency…"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label="Search documents"
            />
            {searchQuery && (
              <button
                type="button"
                className="search-clear-btn"
                onClick={() => setSearchQuery("")}
                aria-label="Clear search"
              >
                <X size={14} strokeWidth={2} aria-hidden="true" />
              </button>
            )}
          </div>

          <div className="sort-select-wrap">
            <ArrowUpDown size={14} strokeWidth={1.9} className="sort-icon" aria-hidden="true" />
            <select
              className="sort-select"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              aria-label="Sort documents"
            >
              <option value="newest">Newest Upload</option>
              <option value="date_desc">Doc Date (Latest)</option>
              <option value="total_desc">Amount (High → Low)</option>
              <option value="vendor_asc">Vendor (A → Z)</option>
            </select>
          </div>
        </div>
      </div>

      {/* Empty States */}
      {history.length === 0 ? (
        <div className="empty-state">
          <div className="empty-icon-box" aria-hidden="true">
            <SlidersHorizontal size={22} strokeWidth={1.6} />
          </div>
          <h3>No documents processed yet</h3>
          <p>
            Drop a receipt or invoice above to extract line items and run the 5 deterministic
            financial guardrails.
          </p>
        </div>
      ) : filteredRecords.length === 0 ? (
        <div className="empty-state">
          <h3>No matching records</h3>
          <p>Try clearing your search or switching back to all verification statuses.</p>
          <button
            type="button"
            className="btn-secondary btn-sm"
            onClick={() => {
              setSearchQuery("");
              onStatusFilterChange("all");
            }}
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <>
          {/* Desktop Data Table (>= 768px) */}
          <div className="desktop-table-wrap">
            <table className="ledger-table">
              <thead>
                <tr>
                  <th>Document</th>
                  <th>Vendor</th>
                  <th>Date</th>
                  <th>Confidence</th>
                  <th>Status</th>
                  <th className="text-right">Total</th>
                  <th className="text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {filteredRecords.map((rec) => {
                  const data = rec.confirmed_data || rec.extracted_data || {};
                  const avgConf = getAverageConfidence(rec);
                  const flagCount = rec.guardrail_flags?.length || 0;
                  const isPdf = (rec.filename || "").toLowerCase().endsWith(".pdf");

                  return (
                    <tr
                      key={rec.id}
                      className="ledger-row"
                      onClick={() => onOpenReview(rec, filteredRecords)}
                    >
                      <td>
                        <div className="doc-file-cell">
                          <span className="file-type-badge" aria-hidden="true">
                            {isPdf ? <FileText size={15} /> : <ImageIcon size={15} />}
                          </span>
                          <div className="file-meta">
                            <span className="doc-filename numeric-data">{rec.filename}</span>
                            {flagCount > 0 && rec.status !== "confirmed" && (
                              <span className="flag-mini-note">
                                {flagCount} guardrail {flagCount === 1 ? "flag" : "flags"}
                              </span>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="doc-vendor">{data.vendor || "Unknown Vendor"}</td>
                      <td className="numeric-data text-secondary">{data.date || "—"}</td>
                      <td>
                        <ConfidenceMeter score={avgConf} />
                      </td>
                      <td>
                        <StatusBadge record={rec} />
                      </td>
                      <td className="text-right doc-total numeric-data">
                        {formatMoney(data.currency, data.total)}
                      </td>
                      <td className="text-right">
                        <button
                          type="button"
                          className="btn-secondary btn-sm row-action-btn"
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpenReview(rec, filteredRecords);
                          }}
                        >
                          <span>{rec.status === "confirmed" ? "Inspect" : "Review"}</span>
                          <ChevronRight size={14} strokeWidth={2} aria-hidden="true" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Card List (< 768px) */}
          <div className="mobile-ledger-list">
            {filteredRecords.map((rec) => {
              const data = rec.confirmed_data || rec.extracted_data || {};
              const avgConf = getAverageConfidence(rec);
              const flagCount = rec.guardrail_flags?.length || 0;

              return (
                <article className="mobile-ledger-card" key={rec.id}>
                  <div className="mobile-card-top">
                    <div className="mobile-card-identity">
                      <h3 className="mobile-vendor">{data.vendor || "Unknown Vendor"}</h3>
                      <p className="mobile-filename numeric-data">{rec.filename}</p>
                    </div>
                    <StatusBadge record={rec} />
                  </div>

                  <div className="mobile-card-metrics">
                    <div className="mobile-metric">
                      <span className="mobile-metric-label">Date</span>
                      <span className="numeric-data">{data.date || "—"}</span>
                    </div>
                    <div className="mobile-metric">
                      <span className="mobile-metric-label">AI Conf.</span>
                      <ConfidenceMeter score={avgConf} />
                    </div>
                    <div className="mobile-metric align-right">
                      <span className="mobile-metric-label">Total</span>
                      <span className="mobile-total numeric-data">
                        {formatMoney(data.currency, data.total)}
                      </span>
                    </div>
                  </div>

                  {flagCount > 0 && rec.status !== "confirmed" && (
                    <div className="mobile-flag-strip">
                      <ShieldAlert size={14} strokeWidth={2} aria-hidden="true" />
                      <span>
                        {flagCount} guardrail {flagCount === 1 ? "flag" : "flags"} raised
                      </span>
                    </div>
                  )}

                  <button
                    type="button"
                    className="btn-secondary mobile-review-cta"
                    onClick={() => onOpenReview(rec, filteredRecords)}
                  >
                    <span>{rec.status === "confirmed" ? "Inspect Verified Record" : "Review & Verify"}</span>
                    <ChevronRight size={16} strokeWidth={2} aria-hidden="true" />
                  </button>
                </article>
              );
            })}
          </div>
        </>
      )}
    </section>
  );
}
