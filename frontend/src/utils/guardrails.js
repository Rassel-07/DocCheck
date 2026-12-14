export const RECOGNIZED_CURRENCY_CODES = new Set([
  "USD", "EUR", "GBP", "INR", "CAD", "AUD", "JPY", "CHF", "CNY", "NZD",
  "SGD", "HKD", "SEK", "NOK", "KRW", "MXN", "ZAR", "TRY", "AED", "SAR",
  "THB", "IDR", "MYR", "PHP", "PLN", "DKK", "HUF", "CZK", "ILS", "CLP",
  "EGP", "PKR", "BDT", "VND", "BRL", "ARS", "COP", "PEN", "TWD"
]);

function parseNumber(val) {
  const num = typeof val === "number" ? val : parseFloat(val);
  return Number.isFinite(num) ? num : NaN;
}

function parseDateString(dateStr) {
  if (!dateStr || typeof dateStr !== "string") return null;
  const clean = dateStr.trim();
  if (!clean) return null;

  // Strict YYYY-MM-DD
  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(clean);
  if (isoMatch) {
    const [, y, m, d] = isoMatch.map(Number);
    const dt = new Date(y, m - 1, d);
    if (dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d) {
      return dt;
    }
    return null;
  }

  // DD-MM-YYYY or DD/MM/YYYY or MM/DD/YYYY
  const slashDash = /^(\d{2})[-/](\d{2})[-/](\d{4})$/.exec(clean);
  if (slashDash) {
    const first = Number(slashDash[1]);
    const second = Number(slashDash[2]);
    const year = Number(slashDash[3]);
    // Try MM/DD/YYYY if slash and first <= 12, else DD/MM/YYYY
    const isSlash = clean.includes("/");
    const month = isSlash && first <= 12 ? first : second;
    const day = isSlash && first <= 12 ? second : first;
    const dt = new Date(year, month - 1, day);
    if (dt.getFullYear() === year && dt.getMonth() === month - 1 && dt.getDate() === day) {
      return dt;
    }
    return null;
  }

  // ISO timestamp fallback
  const parsed = new Date(clean);
  if (!Number.isNaN(parsed.getTime()) && clean.includes("-")) {
    return new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate());
  }

  return null;
}

/**
 * Evaluates all 5 deterministic DocuCheck financial guardrails client-side
 * in real time as the reviewer edits fields.
 */
export function evaluateLiveGuardrails(formData) {
  const lineItems = Array.isArray(formData?.line_items) ? formData.line_items : [];
  const subtotal = parseNumber(formData?.subtotal);
  const tax = parseNumber(formData?.tax);
  const total = parseNumber(formData?.total);
  const dateStr = formData?.date || "";
  const currencyStr = (formData?.currency || "").trim().toUpperCase();

  const safeSubtotal = Number.isNaN(subtotal) ? 0 : subtotal;
  const safeTax = Number.isNaN(tax) ? 0 : tax;
  const safeTotal = Number.isNaN(total) ? 0 : total;

  // Rule 1: Line items sum == subtotal (within 1% or 0.01)
  const lineSum = lineItems.reduce((acc, item) => {
    const amt = parseNumber(item?.amount);
    return acc + (Number.isNaN(amt) ? 0 : amt);
  }, 0);
  const rule1Tolerance = Math.max(0.01, 0.01 * Math.abs(safeSubtotal));
  const rule1Diff = lineSum - safeSubtotal;
  const rule1Applicable = lineItems.length > 0;
  const rule1Passed = !rule1Applicable || Math.abs(rule1Diff) <= rule1Tolerance;

  // Rule 2: subtotal + tax == total (within 1% or 0.01)
  const expectedTotal = safeSubtotal + safeTax;
  const rule2Tolerance = Math.max(0.01, 0.01 * Math.abs(safeTotal));
  const rule2Diff = expectedTotal - safeTotal;
  const rule2Passed = !Number.isNaN(subtotal) && !Number.isNaN(tax) && !Number.isNaN(total) && Math.abs(rule2Diff) <= rule2Tolerance;

  // Rule 3: Valid date & not in future
  const parsedDate = parseDateString(dateStr);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let rule3Passed = false;
  let rule3Detail = "Date is missing or invalid (use YYYY-MM-DD)";
  if (parsedDate) {
    if (parsedDate > today) {
      rule3Passed = false;
      rule3Detail = `Date ${dateStr} is in the future`;
    } else {
      rule3Passed = true;
      rule3Detail = "Valid historical transaction date";
    }
  }

  // Rule 4: Total > 0
  const rule4Passed = !Number.isNaN(total) && total > 0;

  // Rule 5: Recognized 3-letter ISO-4217 currency code
  const isThreeLetters = /^[A-Z]{3}$/.test(currencyStr);
  const rule5Passed = isThreeLetters && RECOGNIZED_CURRENCY_CODES.has(currencyStr);

  const rules = [
    {
      id: "line_items",
      field: "subtotal",
      label: "Line Items Sum",
      passed: rule1Passed,
      detail: !rule1Applicable
        ? "No line items entered (skipped)"
        : rule1Passed
        ? `Items sum (${lineSum.toFixed(2)}) matches subtotal`
        : `Items sum to ${lineSum.toFixed(2)}, subtotal is ${safeSubtotal.toFixed(2)}`,
      suggestedValue: rule1Applicable ? Number(lineSum.toFixed(2)) : null,
    },
    {
      id: "subtotal_tax",
      field: "total",
      label: "Subtotal + Tax = Total",
      passed: rule2Passed,
      detail: rule2Passed
        ? `${safeSubtotal.toFixed(2)} + ${safeTax.toFixed(2)} = ${safeTotal.toFixed(2)}`
        : `Expected ${expectedTotal.toFixed(2)}, total is ${safeTotal.toFixed(2)}`,
      suggestedValue: Number(expectedTotal.toFixed(2)),
    },
    {
      id: "date",
      field: "date",
      label: "Transaction Date",
      passed: rule3Passed,
      detail: rule3Detail,
    },
    {
      id: "total_positive",
      field: "total",
      label: "Positive Total",
      passed: rule4Passed,
      detail: rule4Passed
        ? `Total (${safeTotal.toFixed(2)}) is positive`
        : "Total must be greater than 0",
    },
    {
      id: "currency",
      field: "currency",
      label: "ISO-4217 Currency",
      passed: rule5Passed,
      detail: rule5Passed
        ? `${currencyStr} is a recognized currency`
        : currencyStr
        ? `'${currencyStr}' is not a recognized 3-letter ISO code`
        : "Currency code is required (e.g. USD, EUR, INR)",
    },
  ];

  const failingRules = rules.filter((r) => !r.passed);

  return {
    rules,
    failingRules,
    allPassed: failingRules.length === 0,
    lineSum: Number(lineSum.toFixed(2)),
    expectedTotal: Number(expectedTotal.toFixed(2)),
  };
}

export function getAverageConfidence(record) {
  const conf = record?.extracted_data?.confidence;
  if (!conf || typeof conf !== "object") return null;
  const vals = Object.values(conf).filter((v) => typeof v === "number");
  if (vals.length === 0) return null;
  const avg = vals.reduce((a, b) => a + b, 0) / vals.length;
  return Math.round(avg * 100);
}

export function formatMoney(currency, amount) {
  const code = (currency || "USD").trim().toUpperCase();
  const num = typeof amount === "number" ? amount : parseFloat(amount);
  const formatted = Number.isFinite(num)
    ? num.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
    : "0.00";
  return `${code} ${formatted}`;
}
