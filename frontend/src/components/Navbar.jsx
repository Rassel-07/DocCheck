import React from "react";
import { Sun, Moon, ShieldCheck } from "lucide-react";

export default function Navbar({
  theme,
  onToggleTheme,
  backendStatus,
  view,
  onBackToList,
  totalCount,
  reviewCount,
}) {
  return (
    <header className="navbar">
      <div className="navbar-inner">
        <div className="navbar-left">
          <button
            type="button"
            className="brand-button"
            onClick={onBackToList}
            aria-label="DocuCheck Home"
          >
            <span className="brand-mark" aria-hidden="true">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                <path
                  d="M6 3.5H14.5L18.5 7.5V20.5H6V3.5Z"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinejoin="round"
                />
                <path
                  d="M14 3.5V8H18.5"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinejoin="round"
                />
                <path
                  d="M9 13.5L11.2 15.7L15.5 11.2"
                  stroke="var(--accent-brand)"
                  strokeWidth="2.1"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </span>
            <span className="brand-copy">
              <span className="brand-title font-serif">DocuCheck</span>
              <span className="brand-subtitle">Audit &amp; Extraction</span>
            </span>
          </button>
        </div>

        <div className="navbar-right">
          <div
            className={`connection-pill ${
              backendStatus === "online"
                ? "is-online"
                : backendStatus === "offline"
                ? "is-offline"
                : "is-checking"
            }`}
            title={
              backendStatus === "online"
                ? "Backend verification API connected"
                : backendStatus === "offline"
                ? "Unable to reach backend API"
                : "Checking backend status"
            }
          >
            <span className="status-dot" aria-hidden="true" />
            <span className="connection-label">
              {backendStatus === "online"
                ? "API Ready"
                : backendStatus === "offline"
                ? "API Offline"
                : "Connecting"}
            </span>
          </div>

          {view === "list" && (
            <div className="nav-summary-pill" aria-label={`${totalCount} documents, ${reviewCount} need review`}>
              <ShieldCheck size={14} strokeWidth={2} aria-hidden="true" />
              <span className="numeric-data">{totalCount}</span>
              <span className="nav-summary-sep">·</span>
              <span className={reviewCount > 0 ? "text-amber-inline" : ""}>
                <span className="numeric-data">{reviewCount}</span> flagged
              </span>
            </div>
          )}

          <button
            type="button"
            className="btn-icon theme-toggle-btn"
            onClick={onToggleTheme}
            aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
            aria-pressed={theme === "dark"}
            title={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
          >
            {theme === "dark" ? (
              <Sun size={18} strokeWidth={1.8} aria-hidden="true" />
            ) : (
              <Moon size={18} strokeWidth={1.8} aria-hidden="true" />
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
