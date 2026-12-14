import React from "react";
import { CheckCircle2, AlertTriangle, X } from "lucide-react";

export default function Toast({ toast, onDismiss }) {
  if (!toast) return null;
  const isError = toast.type === "error";

  return (
    <div
      className={`toast-banner ${isError ? "toast-error" : "toast-success"}`}
      role={isError ? "alert" : "status"}
      aria-live="polite"
    >
      <div className="toast-content">
        {isError ? (
          <AlertTriangle size={18} strokeWidth={2} aria-hidden="true" />
        ) : (
          <CheckCircle2 size={18} strokeWidth={2} aria-hidden="true" />
        )}
        <span>{toast.message}</span>
      </div>
      {onDismiss && (
        <button
          type="button"
          className="toast-close"
          onClick={onDismiss}
          aria-label="Dismiss notification"
        >
          <X size={15} strokeWidth={2} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
