import os
import sys
import json
import time
from pathlib import Path
from datetime import datetime

backend_dir = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(backend_dir))

from app.config import GEMINI_API_KEY
from app.services.file_validation import validate_magic_bytes
from app.services.gemini_service import extract_document_data
from app.services.guardrails import run_guardrails

CONFIDENCE_THRESHOLD = 0.75

def is_float_equal(val1, val2, tolerance=0.01):
    try:
        f1, f2 = float(val1), float(val2)
        diff = abs(f1 - f2)
        return diff <= max(tolerance, 0.01 * abs(f2))
    except (ValueError, TypeError):
        return False

def compare_field(field_name, extracted_val, label_val):
    if field_name == "vendor":
        # Normalize whitespace and case for vendor matching (e.g. 'JAVA CENTRAL CAFETERIA' vs 'JAVACENTRAL CAFETERIA')
        v1 = " ".join(str(extracted_val).split()).lower().replace(" ", "")
        v2 = " ".join(str(label_val).split()).lower().replace(" ", "")
        return v1 == v2
    elif field_name == "date":
        return str(extracted_val).strip() == str(label_val).strip()
    elif field_name == "currency":
        return str(extracted_val).strip().upper() == str(label_val).strip().upper()
    elif field_name in ("total", "subtotal", "tax"):
        return is_float_equal(extracted_val, label_val)
    elif field_name == "line_item_count":
        return int(extracted_val) == int(label_val)
    return str(extracted_val) == str(label_val)

def run_eval():
    eval_dir = backend_dir / "eval"
    labels_file = eval_dir / "labels.json"
    samples_dir = backend_dir / "samples"
    
    api_key = GEMINI_API_KEY or os.environ.get("GEMINI_API_KEY", "")
    is_mock = os.environ.get("MOCK_GEMINI", "").lower() == "true" or api_key == "mock"
    
    if is_mock:
        print("\n" + "=" * 80)
        print("⚠️  WARNING: EVALUATION IS RUNNING IN MOCK MODE (MOCK_GEMINI=true)  ⚠️")
        print("THIS IS A MOCK DEMO AND DOES NOT MEASURE REAL GEMINI API ACCURACY!")
        print("TO TEST REAL MODEL ACCURACY, SET GEMINI_API_KEY IN .env AND UNSET MOCK_GEMINI.")
        print("=" * 80 + "\n")
        sys.stdout.flush()
    elif not api_key:
        print("\n" + "X" * 80)
        print("❌ CRITICAL EVALUATION FAILURE: GEMINI_API_KEY is not configured in .env or environment!")
        print("Live API extraction cannot run without a valid GEMINI_API_KEY.")
        print("Please set GEMINI_API_KEY in .env to run live API evaluation.")
        print("X" * 80 + "\n")
        sys.stdout.flush()
        sys.exit(1)

    if not labels_file.exists():
        print(f"[-] Labels file not found at {labels_file}")
        sys.exit(1)
        
    with open(labels_file, "r") as f:
        labels = json.load(f)
        
    sample_files = sorted([f for f in samples_dir.glob("*.*") if f.name in labels], key=lambda x: x.name)
    if not sample_files:
        print("[-] No matching labeled sample files found in backend/samples.")
        sys.exit(1)
        
    field_counts = {"vendor": 0, "date": 0, "total": 0, "currency": 0, "line_item_count": 0}
    field_matches = {"vendor": 0, "date": 0, "total": 0, "currency": 0, "line_item_count": 0}
    
    total_documents = 0
    all_fields_correct_documents = 0
    
    low_confidence_flagged_count = 0
    low_confidence_actually_wrong_count = 0
    
    doc_results = []
    
    for idx, sample_path in enumerate(sample_files, 1):
        filename = sample_path.name
        gt = labels[filename]
        total_documents += 1
        
        print(f"[{idx}/{len(sample_files)}] Processing live extraction for: {filename}...", flush=True)
        
        with open(sample_path, "rb") as f:
            file_bytes = f.read()
            
        try:
            mime_type = validate_magic_bytes(file_bytes)
        except Exception:
            mime_type = "image/png"
            
        extracted = None
        for attempt in range(5):
            try:
                extracted = extract_document_data(file_bytes, mime_type)
                break
            except Exception as err:
                print(f"  [Attempt {attempt+1}] Extraction error on {filename}: {err}. Waiting 4s...", flush=True)
                time.sleep(4.0)
                
        if not extracted:
            print(f"  [-] FAILED to extract {filename} after 5 attempts.", flush=True)
            continue

        confidence = extracted.get("confidence", {})
        guardrail_flags = run_guardrails(extracted)
        
        ext_values = {
            "vendor": extracted.get("vendor", ""),
            "date": extracted.get("date", ""),
            "total": extracted.get("total", 0.0),
            "currency": extracted.get("currency", ""),
            "line_item_count": len(extracted.get("line_items", []))
        }
        
        doc_is_perfect = True
        field_evals = {}
        
        for field in ["vendor", "date", "total", "currency", "line_item_count"]:
            if field in gt:
                field_counts[field] += 1
                is_correct = compare_field(field, ext_values[field], gt[field])
                if is_correct:
                    field_matches[field] += 1
                else:
                    doc_is_perfect = False
                    
                conf_score = confidence.get(field, 1.0) if field != "line_item_count" else confidence.get("line_items", 1.0)
                
                field_evals[field] = {
                    "extracted": ext_values[field],
                    "ground_truth": gt[field],
                    "correct": is_correct,
                    "confidence": conf_score
                }
                
                if isinstance(conf_score, (int, float)) and conf_score < CONFIDENCE_THRESHOLD:
                    low_confidence_flagged_count += 1
                    if not is_correct:
                        low_confidence_actually_wrong_count += 1
                        
        if doc_is_perfect:
            all_fields_correct_documents += 1
            
        doc_results.append({
            "filename": filename,
            "perfect": doc_is_perfect,
            "fields": field_evals,
            "guardrail_flags": guardrail_flags
        })
        
        time.sleep(2.0)

    mode_str = "MOCK MODE (MOCK_GEMINI=true - DEMO ONLY)" if is_mock else "LIVE GEMINI API MODE (gemini-3.5-flash-lite)"
    
    report_lines = []
    report_lines.append("# DocuCheck Extraction Accuracy & Confidence Evaluation Report")
    report_lines.append(f"\n- **EXECUTION MODE**: `{mode_str}`")
    report_lines.append(f"- **Evaluation Date**: {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}")
    report_lines.append(f"- **Total Labeled Documents Evaluated**: {total_documents}")
    acc_pct = (all_fields_correct_documents / total_documents * 100) if total_documents > 0 else 0.0
    report_lines.append(f"- **Overall Document Accuracy (100% Perfect Matches)**: {acc_pct:.1f}% ({all_fields_correct_documents}/{total_documents})\n")
    
    report_lines.append("## 1. Field-Level Accuracy Summary\n")
    report_lines.append("| Field | Evaluated | Correct | Accuracy (%) |")
    report_lines.append("|-------|-----------|---------|--------------|")
    
    for f_name in ["vendor", "date", "total", "currency", "line_item_count"]:
        cnt = field_counts[f_name]
        correct = field_matches[f_name]
        acc = (correct / cnt * 100) if cnt > 0 else 0.0
        report_lines.append(f"| `{f_name}` | {cnt} | {correct} | {acc:.1f}% |")
        
    report_lines.append("\n## 2. Model Confidence Score Calibration & Trustworthiness\n")
    if low_confidence_flagged_count > 0:
        prec = (low_confidence_actually_wrong_count / low_confidence_flagged_count) * 100
        report_lines.append(f"- **Low Confidence Flags (< 0.75)**: {low_confidence_flagged_count} field(s) flagged")
        report_lines.append(f"- **Actually Incorrect Fields**: {low_confidence_actually_wrong_count}")
        report_lines.append(f"- **Confidence Score Trustworthiness**: {prec:.1f}% of low-confidence warnings caught genuine extraction errors.")
    else:
        report_lines.append("- **Low Confidence Flags (< 0.75)**: 0 fields flagged (All evaluated fields passed model confidence >= 0.75).")
        
    report_lines.append("\n## 3. Document Breakdown\n")
    for res in doc_results:
        status_str = "✅ Perfect Match" if res["perfect"] else "⚠️ Discrepancies Found"
        report_lines.append(f"### Document: `{res['filename']}` ({status_str})\n")
        report_lines.append("| Field | Extracted Value | Ground Truth | Match? | Model Confidence |")
        report_lines.append("|-------|-----------------|--------------|--------|------------------|")
        for f_name, f_data in res["fields"].items():
            m_str = "✅" if f_data["correct"] else "❌"
            conf_val = f_data['confidence']
            c_str = f"{round(conf_val * 100)}%" if isinstance(conf_val, (int, float)) else str(conf_val)
            report_lines.append(f"| `{f_name}` | `{f_data['extracted']}` | `{f_data['ground_truth']}` | {m_str} | {c_str} |")
        if res["guardrail_flags"]:
            report_lines.append("\n**Guardrail Flags Raised**:")
            for flag in res["guardrail_flags"]:
                report_lines.append(f"- `{flag}`")
        report_lines.append("\n---")
        
    report_text = "\n".join(report_lines)
    
    report_path = eval_dir / "report.md"
    with open(report_path, "w") as f:
        f.write(report_text)
        
    print("\n" + "=" * 60, flush=True)
    print(report_text, flush=True)
    print(f"\n[+] Evaluation report saved to: {report_path}", flush=True)

if __name__ == "__main__":
    run_eval()
