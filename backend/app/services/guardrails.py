import re
from datetime import datetime, date
from typing import List, Dict, Any, Optional

# List of recognized ISO 4217 3-letter currency codes
RECOGNIZED_CURRENCY_CODES = {
    "USD", "EUR", "GBP", "INR", "CAD", "AUD", "JPY", "CHF", "CNY", "NZD",
    "SGD", "HKD", "SEK", "NOK", "KRW", "MXN", "ZAR", "TRY", "AED", "SAR",
    "THB", "IDR", "MYR", "PHP", "PLN", "DKK", "HUF", "CZK", "ILS", "CLP",
    "EGP", "PKR", "BDT", "VND", "BRL", "ARS", "COP", "PEN", "TWD", "SAR"
}

def validate_line_items_sum(line_items: List[Dict[str, Any]], subtotal: float) -> Optional[str]:
    """
    Rule 1: Line items sum (sum of amount) must equal subtotal, within 1% tolerance.
    """
    if not line_items:
        return None
        
    line_sum = sum(float(item.get("amount", 0.0)) for item in line_items)
    tolerance = max(0.01, 0.01 * abs(subtotal))
    
    if abs(line_sum - subtotal) > tolerance:
        return f"line_items_mismatch: line items sum to {line_sum:.2f} but subtotal says {subtotal:.2f}"
    return None

def validate_subtotal_tax_sum(subtotal: float, tax: float, total: float) -> Optional[str]:
    """
    Rule 2: subtotal + tax must equal total, within 1% tolerance.
    """
    expected_total = subtotal + tax
    tolerance = max(0.01, 0.01 * abs(total))
    
    if abs(expected_total - total) > tolerance:
        return f"subtotal_mismatch: subtotal ({subtotal:.2f}) + tax ({tax:.2f}) equals {expected_total:.2f} but total says {total:.2f}"
    return None

def validate_date(date_str: str, reference_date: Optional[date] = None) -> Optional[str]:
    """
    Rule 3: date must parse as a valid date and not be in the future.
    """
    if not date_str or not isinstance(date_str, str):
        return "invalid_date: date is missing or not a string"
        
    clean_date = date_str.strip()
    parsed_date = None
    
    # Try parsing ISO 8601 formats
    try:
        dt = datetime.fromisoformat(clean_date.replace("Z", "+00:00"))
        parsed_date = dt.date()
    except ValueError:
        for fmt in ("%Y-%m-%d", "%d-%m-%Y", "%m/%d/%Y", "%d/%m/%Y"):
            try:
                parsed_date = datetime.strptime(clean_date, fmt).date()
                break
            except ValueError:
                pass

    if parsed_date is None:
        return f"invalid_date: date '{date_str}' is not a valid date format"
        
    today = reference_date or date.today()
    if parsed_date > today:
        return f"future_date: date '{date_str}' is in the future (today is {today.isoformat()})"
        
    return None

def validate_total_positive(total: float) -> Optional[str]:
    """
    Rule 4: total must be a positive number.
    """
    try:
        val = float(total)
        if val <= 0:
            return f"invalid_total: total must be a positive number, got {val}"
    except (ValueError, TypeError):
        return f"invalid_total: total is not a valid number, got '{total}'"
    return None

def validate_currency(currency_str: str) -> Optional[str]:
    """
    Rule 5: currency must be a recognizable 3-letter code (USD, INR, EUR, etc).
    """
    if not currency_str or not isinstance(currency_str, str):
        return "invalid_currency: currency is missing or not a string"
        
    curr_clean = currency_str.strip().upper()
    if not re.match(r"^[A-Z]{3}$", curr_clean):
        return f"invalid_currency: '{currency_str}' is not a valid 3-letter code format"
        
    if curr_clean not in RECOGNIZED_CURRENCY_CODES:
        return f"unrecognized_currency: '{currency_str}' is not a recognized 3-letter currency code"
        
    return None

def run_guardrails(extracted_data: Dict[str, Any], reference_date: Optional[date] = None) -> List[str]:
    """
    Run all 5 guardrails validation rules on extraction data and return a list of guardrail_flags strings for any failures.
    """
    flags: List[str] = []
    
    line_items = extracted_data.get("line_items") or []
    subtotal = float(extracted_data.get("subtotal", 0.0))
    tax = float(extracted_data.get("tax", 0.0))
    total = float(extracted_data.get("total", 0.0))
    date_str = extracted_data.get("date", "")
    currency_str = extracted_data.get("currency", "")
    
    # Rule 1: Line items sum
    flag1 = validate_line_items_sum(line_items, subtotal)
    if flag1:
        flags.append(flag1)
        
    # Rule 2: Subtotal + Tax = Total
    flag2 = validate_subtotal_tax_sum(subtotal, tax, total)
    if flag2:
        flags.append(flag2)
        
    # Rule 3: Valid date & not in future
    flag3 = validate_date(date_str, reference_date=reference_date)
    if flag3:
        flags.append(flag3)
        
    # Rule 4: Total positive number
    flag4 = validate_total_positive(total)
    if flag4:
        flags.append(flag4)
        
    # Rule 5: Recognizable 3-letter currency
    flag5 = validate_currency(currency_str)
    if flag5:
        flags.append(flag5)
        
    return flags
