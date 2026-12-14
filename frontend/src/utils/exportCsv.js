function escapeCsvCell(value) {
  const str = value === null || value === undefined ? "" : String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportLedgerCsv(records) {
  const headers = [
    "ID",
    "Filename",
    "Vendor",
    "Date",
    "Currency",
    "Subtotal",
    "Tax",
    "Total",
    "Line Items Count",
    "Status",
    "Guardrail Flags",
    "Confirmed At",
    "Created At",
  ];

  const rows = records.map((rec) => {
    const data = rec.confirmed_data || rec.extracted_data || {};
    return [
      rec.id,
      rec.filename,
      data.vendor || "",
      data.date || "",
      data.currency || "",
      typeof data.subtotal === "number" ? data.subtotal.toFixed(2) : data.subtotal ?? "",
      typeof data.tax === "number" ? data.tax.toFixed(2) : data.tax ?? "",
      typeof data.total === "number" ? data.total.toFixed(2) : data.total ?? "",
      Array.isArray(data.line_items) ? data.line_items.length : 0,
      rec.status || "",
      Array.isArray(rec.guardrail_flags) ? rec.guardrail_flags.join("; ") : "",
      rec.confirmed_at || "",
      rec.created_at || "",
    ].map(escapeCsvCell).join(",");
  });

  const csvContent = [headers.join(","), ...rows].join("\n");
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);

  const link = document.createElement("a");
  const dateTag = new Date().toISOString().slice(0, 10);
  link.href = url;
  link.download = `docucheck-ledger-${dateTag}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
