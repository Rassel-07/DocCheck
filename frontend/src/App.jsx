import React, { useState, useEffect } from "react";
import "./App.css";

const API_BASE = import.meta.env.VITE_API_BASE_URL || "http://localhost:8000";
const DEFAULT_API_KEY = import.meta.env.VITE_DOCUCHECK_API_KEY || "DKgsamxv8u5W8ubRa2tx7GWPgwMHPXPa";

function App() {
  const [apiKey, setApiKey] = useState(DEFAULT_API_KEY);
  const [showApiKeyInput, setShowApiKeyInput] = useState(false);
  const [view, setView] = useState("list");
  const [selectedFile, setSelectedFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [history, setHistory] = useState([]);
  const [activeRecord, setActiveRecord] = useState(null);
  const [formData, setFormData] = useState(null);
  const [confirmSuccess, setConfirmSuccess] = useState(false);
  const [docBlobUrl, setDocBlobUrl] = useState(null);

  useEffect(() => {
    fetchHistory();
    return () => {
      if (docBlobUrl) URL.revokeObjectURL(docBlobUrl);
    };
  }, [apiKey]);

  const getAuthHeaders = () => ({
    "X-API-Key": apiKey,
  });

  const fetchHistory = async () => {
    try {
      const res = await fetch(`${API_BASE}/extractions`, {
        headers: getAuthHeaders(),
      });
      if (res.ok) {
        const data = await res.json();
        setHistory(data);
        setError(null);
      } else if (res.status === 401) {
        setError("Unauthorized: Invalid or missing API Key.");
      }
    } catch (e) {
      setError("Unable to connect to DocuCheck backend service.");
    }
  };

  const handleFileDrop = (e) => {
    e.preventDefault();
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFileSelected(e.dataTransfer.files[0]);
    }
  };

  const handleFileInput = (e) => {
    if (e.target.files && e.target.files[0]) {
      handleFileSelected(e.target.files[0]);
    }
  };

  const handleFileSelected = async (file) => {
    setSelectedFile(file);
    setError(null);
    setLoading(true);
    setConfirmSuccess(false);

    const data = new FormData();
    data.append("file", file);

    try {
      const res = await fetch(`${API_BASE}/extract`, {
        method: "POST",
        headers: getAuthHeaders(),
        body: data,
      });

      const result = await res.json();
      if (!res.ok) {
        throw new Error(result.detail || "Extraction failed");
      }

      await openReviewScreen(result);
      fetchHistory();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const loadAuthenticatedDocumentBlob = async (recordId) => {
    try {
      const res = await fetch(`${API_BASE}/extractions/${recordId}/file`, {
        headers: getAuthHeaders(),
      });
      if (res.ok) {
        const blob = await res.blob();
        if (docBlobUrl) URL.revokeObjectURL(docBlobUrl);
        const url = URL.createObjectURL(blob);
        setDocBlobUrl(url);
      }
    } catch (e) {
      // Silent catch
    }
  };

  const openReviewScreen = async (record) => {
    setActiveRecord(record);
    const baseData = record.confirmed_data || record.extracted_data;
    setFormData({
      vendor: baseData.vendor || "",
      date: baseData.date || "",
      subtotal: baseData.subtotal !== undefined ? baseData.subtotal : 0,
      tax: baseData.tax !== undefined ? baseData.tax : 0,
      total: baseData.total !== undefined ? baseData.total : 0,
      currency: baseData.currency || "USD",
      line_items: baseData.line_items ? [...baseData.line_items] : [],
    });
    setView("review");
    await loadAuthenticatedDocumentBlob(record.id);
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

  const handleConfirmAndSave = async () => {
    if (!activeRecord) return;
    setLoading(true);

    const payload = {
      vendor: formData.vendor,
      date: formData.date,
      subtotal: parseFloat(formData.subtotal) || 0,
      tax: parseFloat(formData.tax) || 0,
      total: parseFloat(formData.total) || 0,
      currency: formData.currency,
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
      setConfirmSuccess(true);
      setTimeout(() => {
        setConfirmSuccess(false);
      }, 4000);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const isFieldFlagged = (fieldName) => {
    if (!activeRecord) return { flagged: false, reason: "" };

    const conf = activeRecord.extracted_data?.confidence?.[fieldName];
    const isLowConfidence = conf !== undefined && conf < 0.75;

    const matchingFlag = activeRecord.guardrail_flags?.find((flag) =>
      flag.toLowerCase().includes(fieldName.toLowerCase())
    );

    if (isLowConfidence || matchingFlag) {
      const reasons = [];
      if (isLowConfidence) reasons.push(`Low confidence (${Math.round(conf * 100)}%)`);
      if (matchingFlag) reasons.push(matchingFlag);
      return { flagged: true, reason: reasons.join(" | ") };
    }
    return { flagged: false, reason: "" };
  };

  const getStatusBadge = (record) => {
    if (record.status === "confirmed") {
      return <span className="status-badge badge-confirmed">Confirmed</span>;
    }
    if (record.status === "needs_review" || (record.guardrail_flags && record.guardrail_flags.length > 0)) {
      return <span className="status-badge badge-needs-review">Needs Review</span>;
    }
    return <span className="status-badge badge-clean">Clean</span>;
  };

  return (
    <div className="app-container">
      {/* Minimal Warm Ledger Navbar */}
      <header className="navbar">
        <div className="brand">
          <div className="logo-icon" aria-hidden="true">🧾</div>
          <div className="brand-text">
            <h1 className="brand-title">DocuCheck</h1>
            <div className="brand-tagline">Financial Document Verification</div>
          </div>
        </div>

        <div className="nav-actions">
          {/* API Key Controller / Input Field */}
          <div className="api-key-control">
            <button
              type="button"
              className="btn-api-key-toggle"
              onClick={() => setShowApiKeyInput(!showApiKeyInput)}
              title="Configure API Key"
            >
              🔑 <span className="api-key-label">API Key</span>
            </button>
            {showApiKeyInput && (
              <div className="api-key-popover">
                <label htmlFor="api-key-input" className="api-key-input-label">Backend X-API-Key</label>
                <div className="api-key-input-group">
                  <input
                    id="api-key-input"
                    type="password"
                    value={apiKey}
                    onChange={(e) => setApiKey(e.target.value)}
                    placeholder="Enter API Key"
                    className="api-key-input"
                  />
                  <button
                    type="button"
                    className="btn-secondary btn-sm"
                    onClick={() => setShowApiKeyInput(false)}
                  >
                    Done
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Document Count Pill (Tag in muted #A78D78 tone, not a button) */}
          <div className="nav-stat-tag">
            <span className="stat-label">Documents</span>
            <span className="stat-count-badge numeric-data">{history.length}</span>
          </div>
        </div>
      </header>

      <main className="main-content">
        {/* Upload & List View */}
        {view === "list" && (
          <div className="list-view">
            {confirmSuccess && (
              <div className="toast-success">
                <span className="toast-icon">✓</span>
                <span>Document verified and saved to database successfully!</span>
              </div>
            )}

            {/* Document Upload Card */}
            <div className="card upload-card">
              <div className="card-header">
                <h2 className="card-title">Upload Financial Document</h2>
                <p className="subtitle">Upload receipts or invoices (.pdf, .jpg, .png) for AI extraction & guardrail verification.</p>
              </div>

              <div
                className="dropzone"
                onDragOver={(e) => e.preventDefault()}
                onDrop={handleFileDrop}
                onClick={() => document.getElementById("file-upload-input").click()}
              >
                <input
                  id="file-upload-input"
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png"
                  onChange={handleFileInput}
                  style={{ display: "none" }}
                />
                {loading ? (
                  <div className="loading-state">
                    <div className="spinner"></div>
                    <p className="primary-text">Extracting financial fields with Gemini AI...</p>
                  </div>
                ) : (
                  <>
                    <div className="upload-icon-wrapper">📥</div>
                    <p className="primary-text">Drag and drop file here, or browse files</p>
                    <p className="secondary-text">Supported formats: PDF, PNG, JPG (Max 10MB)</p>
                    <div className="dropzone-cta">
                      <button
                        type="button"
                        className="btn-primary btn-upload-trigger"
                        onClick={(e) => {
                          e.stopPropagation();
                          document.getElementById("file-upload-input").click();
                        }}
                      >
                        Choose File
                      </button>
                    </div>
                  </>
                )}
              </div>

              {error && <div className="error-banner">⚠️ {error}</div>}
            </div>

            {/* Processed Documents Card */}
            <div className="card history-card">
              <div className="table-header">
                <div>
                  <h2 className="card-title">Processed Documents</h2>
                  <p className="subtitle">Ledger of processed financial extractions</p>
                </div>
                <div className="nav-stat-tag">
                  <span className="stat-label">Total Records</span>
                  <span className="stat-count-badge numeric-data">{history.length}</span>
                </div>
              </div>

              {history.length === 0 ? (
                <div className="empty-state">
                  <p className="subtitle">No documents processed yet. Upload a receipt or invoice above to get started.</p>
                </div>
              ) : (
                <>
                  {/* Desktop Table View (>= 768px) */}
                  <div className="desktop-table-container">
                    <table className="doc-table">
                      <thead>
                        <tr>
                          <th>Filename</th>
                          <th>Vendor</th>
                          <th>Date</th>
                          <th className="text-right">Total</th>
                          <th>Status</th>
                          <th className="text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {history.map((rec) => {
                          const data = rec.confirmed_data || rec.extracted_data;
                          return (
                            <tr key={rec.id}>
                              <td className="doc-filename numeric-data">{rec.filename}</td>
                              <td className="doc-vendor">{data.vendor || "N/A"}</td>
                              <td className="numeric-data date-cell">{data.date || "N/A"}</td>
                              <td className="doc-total numeric-data text-right">
                                {data.currency || "USD"} {typeof data.total === "number" ? data.total.toFixed(2) : data.total}
                              </td>
                              <td>{getStatusBadge(rec)}</td>
                              <td className="text-right">
                                <button
                                  className="btn-secondary btn-review"
                                  onClick={() => openReviewScreen(rec)}
                                >
                                  Review & Edit
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {/* Mobile Stacked Cards List (< 768px) */}
                  <div className="mobile-card-list">
                    {history.map((rec) => {
                      const data = rec.confirmed_data || rec.extracted_data;
                      return (
                        <div className="mobile-doc-card" key={rec.id}>
                          <div className="mobile-doc-card-header">
                            <div>
                              <div className="mobile-doc-vendor">{data.vendor || "Unknown Vendor"}</div>
                              <div className="mobile-doc-filename numeric-data">{rec.filename}</div>
                            </div>
                            <div>{getStatusBadge(rec)}</div>
                          </div>
                          <div className="mobile-doc-card-body">
                            <div className="mobile-doc-detail">
                              <span className="mobile-detail-label">Date:</span>
                              <span className="numeric-data">{data.date || "N/A"}</span>
                            </div>
                            <div className="mobile-doc-detail">
                              <span className="mobile-detail-label">Total Amount:</span>
                              <span className="doc-total numeric-data">
                                {data.currency || "USD"} {typeof data.total === "number" ? data.total.toFixed(2) : data.total}
                              </span>
                            </div>
                          </div>
                          <div className="mobile-doc-card-footer">
                            <button
                              className="btn-secondary btn-review mobile-review-btn"
                              onClick={() => openReviewScreen(rec)}
                            >
                              Review & Edit Document
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          </div>
        )}

        {/* Split Screen Review View */}
        {view === "review" && activeRecord && formData && (
          <div className="review-view">
            <div className="review-header-bar">
              <button className="btn-secondary btn-back" onClick={() => setView("list")}>
                ← Back to List
              </button>
              <div className="review-title-info">
                <span>Reviewing Document:</span>{" "}
                <span className="highlight-filename numeric-data">{activeRecord.filename}</span>
              </div>
            </div>

            <div className="split-screen">
              {/* Left Column: Original Document Viewer */}
              <div className="card left-viewer">
                <div className="card-header-compact">
                  <h3 className="card-title">Original Document</h3>
                  <span className="doc-type-tag numeric-data">{activeRecord.filename.endsWith(".pdf") ? "PDF" : "IMAGE"}</span>
                </div>
                <div className="viewer-container">
                  {docBlobUrl ? (
                    activeRecord.filename.endsWith(".pdf") ? (
                      <iframe
                        src={docBlobUrl}
                        title="PDF Viewer"
                        width="100%"
                        height="100%"
                        style={{ border: "none" }}
                      />
                    ) : (
                      <img src={docBlobUrl} alt="Original Document" />
                    )
                  ) : (
                    <div className="loading-state">
                      <div className="spinner"></div>
                      <p className="loading-doc">Loading document image...</p>
                    </div>
                  )}
                </div>
              </div>

              {/* Perforated Signature Ledger Divider */}
              <div className="ledger-perforated-divider" aria-hidden="true"></div>

              {/* Right Column: Editable Extracted Fields */}
              <div className="card right-form">
                <div className="card-header-compact">
                  <h3 className="card-title">Extracted Ledger Data</h3>
                  <p className="subtitle">Verify and edit extracted financial values before saving.</p>
                </div>

                {activeRecord.guardrail_flags && activeRecord.guardrail_flags.length > 0 && (
                  <div className="guardrails-warning-box">
                    <h4>⚠️ Guardrail Flags Raised</h4>
                    <ul>
                      {activeRecord.guardrail_flags.map((flag, idx) => (
                        <li key={idx}>{flag}</li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="form-grid">
                  {(() => {
                    const flagInfo = isFieldFlagged("vendor");
                    return (
                      <div className={`form-group ${flagInfo.flagged ? "highlighted-field" : ""}`}>
                        <div className="label-bar">
                          <label htmlFor="field-vendor">Vendor Name</label>
                          {flagInfo.flagged && <span className="flag-tag">⚠️ {flagInfo.reason}</span>}
                        </div>
                        <input
                          id="field-vendor"
                          type="text"
                          value={formData.vendor}
                          onChange={(e) => handleFieldChange("vendor", e.target.value)}
                        />
                      </div>
                    );
                  })()}

                  {(() => {
                    const flagInfo = isFieldFlagged("date");
                    return (
                      <div className={`form-group ${flagInfo.flagged ? "highlighted-field" : ""}`}>
                        <div className="label-bar">
                          <label htmlFor="field-date">Date (YYYY-MM-DD)</label>
                          {flagInfo.flagged && <span className="flag-tag">⚠️ {flagInfo.reason}</span>}
                        </div>
                        <input
                          id="field-date"
                          type="text"
                          className="numeric-data"
                          value={formData.date}
                          onChange={(e) => handleFieldChange("date", e.target.value)}
                        />
                      </div>
                    );
                  })()}

                  {(() => {
                    const flagInfo = isFieldFlagged("currency");
                    return (
                      <div className={`form-group ${flagInfo.flagged ? "highlighted-field" : ""}`}>
                        <div className="label-bar">
                          <label htmlFor="field-currency">Currency Code</label>
                          {flagInfo.flagged && <span className="flag-tag">⚠️ {flagInfo.reason}</span>}
                        </div>
                        <input
                          id="field-currency"
                          type="text"
                          className="numeric-data"
                          value={formData.currency}
                          onChange={(e) => handleFieldChange("currency", e.target.value)}
                        />
                      </div>
                    );
                  })()}

                  {(() => {
                    const flagInfo = isFieldFlagged("subtotal");
                    return (
                      <div className={`form-group ${flagInfo.flagged ? "highlighted-field" : ""}`}>
                        <div className="label-bar">
                          <label htmlFor="field-subtotal">Subtotal</label>
                          {flagInfo.flagged && <span className="flag-tag">⚠️ {flagInfo.reason}</span>}
                        </div>
                        <input
                          id="field-subtotal"
                          type="number"
                          step="0.01"
                          className="numeric-data"
                          value={formData.subtotal}
                          onChange={(e) => handleFieldChange("subtotal", e.target.value)}
                        />
                      </div>
                    );
                  })()}

                  {(() => {
                    const flagInfo = isFieldFlagged("tax");
                    return (
                      <div className={`form-group ${flagInfo.flagged ? "highlighted-field" : ""}`}>
                        <div className="label-bar">
                          <label htmlFor="field-tax">Tax</label>
                          {flagInfo.flagged && <span className="flag-tag">⚠️ {flagInfo.reason}</span>}
                        </div>
                        <input
                          id="field-tax"
                          type="number"
                          step="0.01"
                          className="numeric-data"
                          value={formData.tax}
                          onChange={(e) => handleFieldChange("tax", e.target.value)}
                        />
                      </div>
                    );
                  })()}

                  {(() => {
                    const flagInfo = isFieldFlagged("total");
                    return (
                      <div className={`form-group ${flagInfo.flagged ? "highlighted-field" : ""}`}>
                        <div className="label-bar">
                          <label htmlFor="field-total">Total</label>
                          {flagInfo.flagged && <span className="flag-tag">⚠️ {flagInfo.reason}</span>}
                        </div>
                        <input
                          id="field-total"
                          type="number"
                          step="0.01"
                          className="numeric-data"
                          value={formData.total}
                          onChange={(e) => handleFieldChange("total", e.target.value)}
                        />
                      </div>
                    );
                  })()}
                </div>

                {/* Line Items Table */}
                <div className="line-items-editor">
                  <div className="line-items-header">
                    <h4>Line Items Breakdown</h4>
                    <button
                      type="button"
                      className="btn-secondary btn-add-item"
                      onClick={handleAddLineItem}
                    >
                      + Add Line Item
                    </button>
                  </div>

                  <div className="line-items-table-wrapper">
                    <table className="editable-items-table">
                      <thead>
                        <tr>
                          <th>Description</th>
                          <th style={{ width: "75px" }} className="text-right">Qty</th>
                          <th style={{ width: "105px" }} className="text-right">Unit Price</th>
                          <th style={{ width: "105px" }} className="text-right">Amount</th>
                          <th style={{ width: "44px" }}></th>
                        </tr>
                      </thead>
                      <tbody>
                        {formData.line_items.map((item, idx) => (
                          <tr key={idx}>
                            <td>
                              <input
                                type="text"
                                value={item.description}
                                onChange={(e) => handleLineItemChange(idx, "description", e.target.value)}
                              />
                            </td>
                            <td>
                              <input
                                type="number"
                                className="numeric-data text-right"
                                value={item.quantity}
                                onChange={(e) => handleLineItemChange(idx, "quantity", e.target.value)}
                              />
                            </td>
                            <td>
                              <input
                                type="number"
                                step="0.01"
                                className="numeric-data text-right"
                                value={item.unit_price}
                                onChange={(e) => handleLineItemChange(idx, "unit_price", e.target.value)}
                              />
                            </td>
                            <td>
                              <input
                                type="number"
                                step="0.01"
                                className="numeric-data text-right"
                                value={item.amount}
                                onChange={(e) => handleLineItemChange(idx, "amount", e.target.value)}
                              />
                            </td>
                            <td className="text-center">
                              <button
                                type="button"
                                className="btn-delete-item"
                                onClick={() => handleRemoveLineItem(idx)}
                                title="Delete Item"
                                aria-label="Delete item"
                              >
                                ✕
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="action-bar">
                  <button
                    type="button"
                    className="btn-primary btn-confirm-save"
                    onClick={handleConfirmAndSave}
                    disabled={loading}
                  >
                    {loading ? "Saving..." : "Confirm and Save"}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

export default App;
