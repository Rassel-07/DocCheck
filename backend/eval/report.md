# DocuCheck Extraction Accuracy & Confidence Evaluation Report

- **EXECUTION MODE**: `LIVE GEMINI API MODE (gemini-3.5-flash-lite)`
- **Evaluation Date**: 2026-08-13 23:17:36
- **Total Labeled Documents Evaluated**: 15
- **Overall Document Accuracy (100% Perfect Matches)**: 93.3% (14/15)

## 1. Field-Level Accuracy Summary

| Field | Evaluated | Correct | Accuracy (%) |
|-------|-----------|---------|--------------|
| `vendor` | 15 | 14 | 93.3% |
| `date` | 15 | 14 | 93.3% |
| `total` | 15 | 14 | 93.3% |
| `currency` | 15 | 15 | 100.0% |
| `line_item_count` | 15 | 15 | 100.0% |

## 2. Model Confidence Score Calibration & Trustworthiness

- **Low Confidence Flags (< 0.75)**: 4 field(s) flagged
- **Actually Incorrect Fields**: 2
- **Confidence Score Trustworthiness**: 50.0% of low-confidence warnings caught genuine extraction errors.

## 3. Document Breakdown

### Document: `messy_grocery_receipt.png` (⚠️ Discrepancies Found)

| Field | Extracted Value | Ground Truth | Match? | Model Confidence |
|-------|-----------------|--------------|--------|------------------|
| `vendor` | `CORNER GROCERY & DELI` | `CORNER GROCERY STORE` | ❌ | 95% |
| `date` | `2026-05-19` | `2026-03-15` | ❌ | 50% |
| `total` | `7.56` | `12.0` | ❌ | 70% |
| `currency` | `USD` | `USD` | ✅ | 95% |
| `line_item_count` | `2` | `2` | ✅ | 80% |

---
### Document: `sample_04_restaurant.png` (✅ Perfect Match)

| Field | Extracted Value | Ground Truth | Match? | Model Confidence |
|-------|-----------------|--------------|--------|------------------|
| `vendor` | `BISTRO BELLA ITALIA` | `BISTRO BELLA ITALIA` | ✅ | 100% |
| `date` | `2026-04-12` | `2026-04-12` | ✅ | 100% |
| `total` | `31.32` | `31.32` | ✅ | 100% |
| `currency` | `USD` | `USD` | ✅ | 100% |
| `line_item_count` | `3` | `3` | ✅ | 100% |

---
### Document: `sample_05_gas_station.png` (✅ Perfect Match)

| Field | Extracted Value | Ground Truth | Match? | Model Confidence |
|-------|-----------------|--------------|--------|------------------|
| `vendor` | `SPEEDY GAS & MART` | `SPEEDY GAS & MART` | ✅ | 100% |
| `date` | `2026-04-14` | `2026-04-14` | ✅ | 100% |
| `total` | `45.5` | `45.5` | ✅ | 100% |
| `currency` | `USD` | `USD` | ✅ | 100% |
| `line_item_count` | `2` | `2` | ✅ | 100% |

---
### Document: `sample_06_hardware.png` (✅ Perfect Match)

| Field | Extracted Value | Ground Truth | Match? | Model Confidence |
|-------|-----------------|--------------|--------|------------------|
| `vendor` | `CITY HARDWARE STORE` | `CITY HARDWARE STORE` | ✅ | 100% |
| `date` | `2026-04-15` | `2026-04-15` | ✅ | 100% |
| `total` | `23.21` | `23.21` | ✅ | 100% |
| `currency` | `USD` | `USD` | ✅ | 100% |
| `line_item_count` | `2` | `2` | ✅ | 100% |

---
### Document: `sample_07_medical.png` (✅ Perfect Match)

| Field | Extracted Value | Ground Truth | Match? | Model Confidence |
|-------|-----------------|--------------|--------|------------------|
| `vendor` | `METRO HEALTH CLINIC` | `METRO HEALTH CLINIC` | ✅ | 100% |
| `date` | `2026-04-18` | `2026-04-18` | ✅ | 100% |
| `total` | `120.0` | `120.0` | ✅ | 100% |
| `currency` | `USD` | `USD` | ✅ | 100% |
| `line_item_count` | `2` | `2` | ✅ | 100% |

---
### Document: `sample_08_hotel.png` (✅ Perfect Match)

| Field | Extracted Value | Ground Truth | Match? | Model Confidence |
|-------|-----------------|--------------|--------|------------------|
| `vendor` | `GRAND PALACE HOTEL` | `GRAND PALACE HOTEL` | ✅ | 100% |
| `date` | `2026-04-20` | `2026-04-20` | ✅ | 100% |
| `total` | `196.0` | `196.0` | ✅ | 90% |
| `currency` | `USD` | `USD` | ✅ | 100% |
| `line_item_count` | `2` | `2` | ✅ | 100% |

**Guardrail Flags Raised**:
- `subtotal_mismatch: subtotal (196.00) + tax (21.00) equals 217.00 but total says 196.00`

---
### Document: `sample_09_taxi.png` (✅ Perfect Match)

| Field | Extracted Value | Ground Truth | Match? | Model Confidence |
|-------|-----------------|--------------|--------|------------------|
| `vendor` | `CITY CAB SERVICE` | `CITY CAB SERVICE` | ✅ | 100% |
| `date` | `2026-04-22` | `2026-04-22` | ✅ | 100% |
| `total` | `39.5` | `39.5` | ✅ | 100% |
| `currency` | `USD` | `USD` | ✅ | 100% |
| `line_item_count` | `2` | `2` | ✅ | 100% |

---
### Document: `sample_10_supermarket.png` (✅ Perfect Match)

| Field | Extracted Value | Ground Truth | Match? | Model Confidence |
|-------|-----------------|--------------|--------|------------------|
| `vendor` | `FRESH FOODS MARKET` | `FRESH FOODS MARKET` | ✅ | 100% |
| `date` | `2026-04-25` | `2026-04-25` | ✅ | 100% |
| `total` | `9.95` | `9.95` | ✅ | 100% |
| `currency` | `USD` | `USD` | ✅ | 100% |
| `line_item_count` | `2` | `2` | ✅ | 100% |

---
### Document: `sample_11_bookstore.png` (✅ Perfect Match)

| Field | Extracted Value | Ground Truth | Match? | Model Confidence |
|-------|-----------------|--------------|--------|------------------|
| `vendor` | `CORNER BOOKSHOP` | `CORNER BOOKSHOP` | ✅ | 100% |
| `date` | `2026-04-28` | `2026-04-28` | ✅ | 100% |
| `total` | `37.78` | `37.78` | ✅ | 100% |
| `currency` | `USD` | `USD` | ✅ | 100% |
| `line_item_count` | `2` | `2` | ✅ | 100% |

---
### Document: `sample_12_coffee_shop.png` (✅ Perfect Match)

| Field | Extracted Value | Ground Truth | Match? | Model Confidence |
|-------|-----------------|--------------|--------|------------------|
| `vendor` | `JAVA CENTRAL CAFETERIA` | `JAVA CENTRAL CAFETERIA` | ✅ | 100% |
| `date` | `2026-05-01` | `2026-05-01` | ✅ | 100% |
| `total` | `9.99` | `9.99` | ✅ | 100% |
| `currency` | `USD` | `USD` | ✅ | 100% |
| `line_item_count` | `2` | `2` | ✅ | 100% |

---
### Document: `sample_13_auto_repair.png` (✅ Perfect Match)

| Field | Extracted Value | Ground Truth | Match? | Model Confidence |
|-------|-----------------|--------------|--------|------------------|
| `vendor` | `APEX AUTO SERVICE` | `APEX AUTO SERVICE` | ✅ | 100% |
| `date` | `2026-05-05` | `2026-05-05` | ✅ | 100% |
| `total` | `75.59` | `75.59` | ✅ | 100% |
| `currency` | `USD` | `USD` | ✅ | 100% |
| `line_item_count` | `2` | `2` | ✅ | 100% |

---
### Document: `sample_14_office_depot.png` (✅ Perfect Match)

| Field | Extracted Value | Ground Truth | Match? | Model Confidence |
|-------|-----------------|--------------|--------|------------------|
| `vendor` | `OFFICE DEPOT HUB` | `OFFICE DEPOT HUB` | ✅ | 100% |
| `date` | `2026-05-08` | `2026-05-08` | ✅ | 100% |
| `total` | `15.64` | `15.64` | ✅ | 100% |
| `currency` | `USD` | `USD` | ✅ | 100% |
| `line_item_count` | `2` | `2` | ✅ | 100% |

---
### Document: `sample_15_electronics.png` (✅ Perfect Match)

| Field | Extracted Value | Ground Truth | Match? | Model Confidence |
|-------|-----------------|--------------|--------|------------------|
| `vendor` | `MEGA BYTE ELECTRONICS` | `MEGA BYTE ELECTRONICS` | ✅ | 100% |
| `date` | `2026-05-10` | `2026-05-10` | ✅ | 100% |
| `total` | `31.3` | `31.3` | ✅ | 100% |
| `currency` | `USD` | `USD` | ✅ | 100% |
| `line_item_count` | `2` | `2` | ✅ | 100% |

---
### Document: `sample_invoice_tech.png` (✅ Perfect Match)

| Field | Extracted Value | Ground Truth | Match? | Model Confidence |
|-------|-----------------|--------------|--------|------------------|
| `vendor` | `TECHCORP SOLUTIONS LLC` | `TECHCORP SOLUTIONS LLC` | ✅ | 99% |
| `date` | `2026-05-20` | `2026-05-20` | ✅ | 99% |
| `total` | `162.0` | `162.0` | ✅ | 70% |
| `currency` | `USD` | `USD` | ✅ | 99% |
| `line_item_count` | `2` | `2` | ✅ | 95% |

---
### Document: `sample_receipt.png` (✅ Perfect Match)

| Field | Extracted Value | Ground Truth | Match? | Model Confidence |
|-------|-----------------|--------------|--------|------------------|
| `vendor` | `ACME SUPPLIES INC.` | `ACME SUPPLIES INC.` | ✅ | 99% |
| `date` | `2026-03-15` | `2026-03-15` | ✅ | 99% |
| `total` | `73.44` | `73.44` | ✅ | 70% |
| `currency` | `USD` | `USD` | ✅ | 99% |
| `line_item_count` | `3` | `3` | ✅ | 85% |

---