import pytest
from datetime import date
from app.services.guardrails import (
    validate_line_items_sum,
    validate_subtotal_tax_sum,
    validate_date,
    validate_total_positive,
    validate_currency,
    run_guardrails
)

# ----------------------------------------------------
# Rule 1 Tests: Line items sum
# ----------------------------------------------------
def test_line_items_sum_pass():
    line_items = [
        {"description": "Item 1", "amount": 10.0},
        {"description": "Item 2", "amount": 31.0}
    ]
    assert validate_line_items_sum(line_items, 41.0) is None

def test_line_items_sum_within_tolerance_pass():
    line_items = [{"description": "Item 1", "amount": 100.0}]
    # 0.5 difference on 100.0 subtotal is 0.5% (<= 1% tolerance)
    assert validate_line_items_sum(line_items, 100.5) is None

def test_line_items_sum_fail():
    line_items = [
        {"description": "Item 1", "amount": 10.0},
        {"description": "Item 2", "amount": 32.5}
    ]
    flag = validate_line_items_sum(line_items, 41.0)
    assert flag is not None
    assert "line_items_mismatch" in flag
    assert "42.50" in flag
    assert "41.00" in flag


# ----------------------------------------------------
# Rule 2 Tests: Subtotal + Tax = Total
# ----------------------------------------------------
def test_subtotal_tax_sum_pass():
    assert validate_subtotal_tax_sum(subtotal=40.0, tax=2.5, total=42.5) is None

def test_subtotal_tax_sum_within_tolerance_pass():
    # Expected 108.0 vs total 108.5 (0.46% difference <= 1%)
    assert validate_subtotal_tax_sum(subtotal=100.0, tax=8.0, total=108.5) is None

def test_subtotal_tax_sum_fail():
    flag = validate_subtotal_tax_sum(subtotal=40.0, tax=2.5, total=50.0)
    assert flag is not None
    assert "subtotal_mismatch" in flag
    assert "42.50" in flag
    assert "50.00" in flag


# ----------------------------------------------------
# Rule 3 Tests: Date parsing and future check
# ----------------------------------------------------
def test_date_valid_pass():
    ref_date = date(2026, 8, 13)
    assert validate_date("2026-03-15", reference_date=ref_date) is None

def test_date_invalid_format_fail():
    flag = validate_date("invalid-date")
    assert flag is not None
    assert "invalid_date" in flag

def test_date_future_fail():
    ref_date = date(2026, 8, 13)
    flag = validate_date("2029-12-31", reference_date=ref_date)
    assert flag is not None
    assert "future_date" in flag


# ----------------------------------------------------
# Rule 4 Tests: Total positive number
# ----------------------------------------------------
def test_total_positive_pass():
    assert validate_total_positive(73.44) is None

def test_total_zero_fail():
    flag = validate_total_positive(0.0)
    assert flag is not None
    assert "invalid_total" in flag

def test_total_negative_fail():
    flag = validate_total_positive(-15.50)
    assert flag is not None
    assert "invalid_total" in flag


# ----------------------------------------------------
# Rule 5 Tests: Currency recognition
# ----------------------------------------------------
def test_currency_valid_pass():
    assert validate_currency("USD") is None
    assert validate_currency("inr") is None
    assert validate_currency("EUR") is None

def test_currency_format_invalid_fail():
    flag = validate_currency("USDD")
    assert flag is not None
    assert "invalid_currency" in flag

def test_currency_unrecognized_fail():
    flag = validate_currency("XXZ")
    assert flag is not None
    assert "unrecognized_currency" in flag


# ----------------------------------------------------
# Comprehensive Integration Tests (run_guardrails)
# ----------------------------------------------------
def test_run_guardrails_all_valid():
    data = {
        "vendor": "ACME Supplies",
        "date": "2026-03-15",
        "line_items": [
            {"description": "Item A", "quantity": 1, "unit_price": 25.0, "amount": 25.0},
            {"description": "Item B", "quantity": 2, "unit_price": 12.5, "amount": 25.0}
        ],
        "subtotal": 50.0,
        "tax": 4.0,
        "total": 54.0,
        "currency": "USD"
    }
    flags = run_guardrails(data, reference_date=date(2026, 8, 13))
    assert flags == []

def test_run_guardrails_multiple_failures():
    data = {
        "vendor": "Bad Invoice",
        "date": "2099-01-01",  # Future date
        "line_items": [
            {"description": "Item A", "amount": 10.0}
        ],
        "subtotal": 41.0,  # Line items sum (10.0) != 41.0
        "tax": 2.5,
        "total": -5.0,     # Negative total & subtotal+tax != total
        "currency": "INVALID"  # Invalid currency format
    }
    flags = run_guardrails(data, reference_date=date(2026, 8, 13))
    assert len(flags) == 5
    assert any("line_items_mismatch" in f for f in flags)
    assert any("subtotal_mismatch" in f for f in flags)
    assert any("future_date" in f for f in flags)
    assert any("invalid_total" in f for f in flags)
    assert any("invalid_currency" in f for f in flags)
