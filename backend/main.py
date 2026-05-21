# ============================================================
# main.py — FastAPI Application
# UPDATED: Single-CSV drift, schema detection, explainability fix
# ============================================================

from fastapi import FastAPI, UploadFile, File, Form
from fastapi.middleware.cors import CORSMiddleware

import pandas as pd
import numpy as np
import os
import json
from datetime import datetime
from typing import Optional
from io import StringIO

from scipy.stats import ks_2samp

from preprocessing import (
    prepare_data, detect_column_types, detect_task_type,
    clean_dataframe, detect_schema,
)
from model_trainer import (
    train_model, save_model, load_model,
    calculate_metrics, init_version_from_history,
)
from drift_ai import compute_psi_report, detect_ai_drift
from decision_engine import should_retrain, is_new_model_better


# -----------------------
# FASTAPI INIT
# -----------------------
app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# -----------------------
# PATHS
# -----------------------
HISTORY_PATH = "history/model_history.json"


# -----------------------
# HELPERS
# -----------------------
def ensure_dirs():
    os.makedirs("models", exist_ok=True)
    os.makedirs("history", exist_ok=True)


def load_history():
    ensure_dirs()
    if not os.path.exists(HISTORY_PATH):
        return []
    with open(HISTORY_PATH, "r") as f:
        return json.load(f)


def save_history(history):
    ensure_dirs()
    with open(HISTORY_PATH, "w") as f:
        json.dump(history, f, indent=4)


@app.on_event("startup")
async def startup_init():
    history = load_history()
    init_version_from_history(history)


# ============================================================
# DATASET UPLOAD (Preview)
# ============================================================
@app.post("/upload-dataset")
async def upload_dataset(file: UploadFile = File(...)):
    try:
        df = pd.read_csv(file.file)
        df_clean = clean_dataframe(df)

        return {
            "columns": list(df_clean.columns),
            "preview": df_clean.head(10).to_dict(),
        }
    except Exception as e:
        return {"error": str(e)}


# ============================================================
# DATASET ANALYSIS
# ============================================================
@app.post("/analyze-dataset")
async def analyze_dataset(file: UploadFile = File(...)):
    try:
        df = pd.read_csv(file.file)
        df_clean = clean_dataframe(df)

        return {
            "rows": len(df_clean),
            "columns": len(df_clean.columns),
            "column_names": list(df_clean.columns),
            "dtypes": {col: str(dtype) for col, dtype in df_clean.dtypes.items()},
            "missing_values": df_clean.isnull().sum().to_dict(),
        }
    except Exception as e:
        return {"error": str(e)}


# ============================================================
# NEW: SCHEMA DETECTION ENDPOINT
# ============================================================
@app.post("/detect-schema")
async def detect_schema_endpoint(file: UploadFile = File(...)):
    """Returns auto-detected column types, target options, and sample values"""
    try:
        df = pd.read_csv(file.file)
        schema = detect_schema(df)
        return schema
    except Exception as e:
        return {"error": str(e)}


# ============================================================
# MODEL HISTORY
# ============================================================
@app.get("/model-history")
async def model_history():
    try:
        history = load_history()
        return {"history": history}
    except Exception as e:
        return {"error": str(e)}


# ============================================================
# CORE DRIFT LOGIC (shared by single & dual endpoints)
# ============================================================
def _run_drift_analysis(ref_df, curr_df, target_column=None):
    """
    Core drift analysis logic — extracted to avoid duplication.
    Works for both single-CSV split and dual-CSV modes.
    """
    # 1) KS TEST
    common_cols = list(set(ref_df.columns).intersection(curr_df.columns))
    if not common_cols:
        return {"error": "No common columns found"}

    dataset_drift_report = {}
    dataset_drift_detected = False

    for col in common_cols:
        if pd.api.types.is_numeric_dtype(ref_df[col]) and pd.api.types.is_numeric_dtype(curr_df[col]):
            ref_vals = ref_df[col].dropna()
            curr_vals = curr_df[col].dropna()

            if len(ref_vals) < 2 or len(curr_vals) < 2:
                continue

            stat, p_value = ks_2samp(ref_vals, curr_vals)
            drift_flag = bool(p_value < 0.05)
            if drift_flag:
                dataset_drift_detected = True

            dataset_drift_report[col] = {
                "p_value": float(p_value),
                "ks_statistic": float(stat),
                "dataset_drift_detected": drift_flag,
            }

    # 2) PSI
    psi_report = compute_psi_report(ref_df, curr_df)
    psi_drift_detected = any(v["psi_drift_detected"] for v in psi_report.values()) if psi_report else False

    # 3) AI DRIFT (Isolation Forest)
    ai_drift_result = detect_ai_drift(ref_df, curr_df)
    ai_drift_detected = ai_drift_result.get("ai_drift_detected", False)

    # 4) MODEL PERFORMANCE
    model = load_model()
    old_model_performance = None
    model_drift_detected = False
    task_type = "regression"

    if target_column is None:
        for candidate in ["close", "target", "label", "y", "Close", "Target", "price", "Price"]:
            if candidate in curr_df.columns:
                target_column = candidate
                break

    if target_column and target_column in curr_df.columns:
        task_type = detect_task_type(curr_df[target_column])

        try:
            X, y, preprocessor, task_type, feature_info = prepare_data(curr_df, target_column)

            if model is not None and len(X) >= 5:
                try:
                    preds = model.predict(X)
                    old_model_performance = calculate_metrics(y, preds, task_type)
                except Exception:
                    old_model_performance = None
        except Exception as prep_err:
            print(f"⚠️ Preprocessing warning: {prep_err}")

    # 5) SMART RETRAINING DECISION
    decision = should_retrain(
        current_metrics=old_model_performance,
        task_type=task_type,
        dataset_drift_detected=dataset_drift_detected or psi_drift_detected,
        ai_drift_detected=ai_drift_detected,
    )

    retrain_status = decision["reason"]
    should_retrain_flag = decision["should_retrain"]

    # 6) SELF-HEALING: RETRAIN → COMPARE → SAVE BEST
    new_model_performance = None
    model_meta = None

    if should_retrain_flag and target_column and target_column in curr_df.columns:
        try:
            X, y, preprocessor, task_type, feature_info = prepare_data(curr_df, target_column)
            new_pipeline, new_metrics, model_name = train_model(X, y, preprocessor, task_type)
            new_model_performance = new_metrics

            if is_new_model_better(old_model_performance, new_metrics, task_type):
                model_meta = save_model(new_pipeline, model_name)
                retrain_status += " → New model saved (better performance)"
            else:
                retrain_status += " → Kept old model (new model was not better)"

            history = load_history()
            history.append({
                "timestamp": datetime.utcnow().isoformat(),
                "retrain_reason": retrain_status,
                "dataset_drift_detected": dataset_drift_detected,
                "psi_drift_detected": psi_drift_detected,
                "ai_drift_detected": ai_drift_detected,
                "model_drift_detected": model_drift_detected,
                "old_model_performance": old_model_performance,
                "new_model_performance": new_model_performance,
                "model_version": model_meta["model_version"] if model_meta else None,
                "model_type": model_meta["model_type"] if model_meta else None,
                "task_type": task_type,
                "target_column": target_column,
                "decision_reasoning": decision,
                "drift_methods_used": ["KS", "PSI", "IsolationForest"],
            })
            save_history(history)

        except Exception as train_err:
            retrain_status += f" → Retrain failed: {train_err}"
            import traceback
            traceback.print_exc()

    return {
        "dataset_drift_report": dataset_drift_report,
        "dataset_drift_detected": dataset_drift_detected,
        "model_performance_before_retrain": old_model_performance,
        "model_drift_detected": model_drift_detected,
        "auto_retraining": retrain_status,
        "new_model_performance": new_model_performance,
        "psi_report": psi_report,
        "psi_drift_detected": psi_drift_detected,
        "ai_drift_result": ai_drift_result,
        "ai_drift_detected": ai_drift_detected,
        "decision": decision,
        "target_column": target_column,
        "task_type": task_type,
    }


# ============================================================
# NEW: SINGLE-CSV DRIFT DETECTION (FIXES BUG #1)
# ============================================================
@app.post("/detect-drift-single")
async def detect_drift_single(
    file: UploadFile = File(...),
    target_column: Optional[str] = Form(None),
    split_ratio: Optional[float] = Form(0.7),
):
    """
    Single-CSV drift detection:
    - First N% rows = reference (baseline)
    - Remaining rows = current (production)
    """
    try:
        ensure_dirs()
        df = pd.read_csv(file.file)
        df = clean_dataframe(df)

        if len(df) < 10:
            return {"error": "Dataset too small for drift detection (need ≥10 rows)"}

        # Split into reference and current
        split_idx = int(len(df) * split_ratio)
        ref_df = df.iloc[:split_idx].copy().reset_index(drop=True)
        curr_df = df.iloc[split_idx:].copy().reset_index(drop=True)

        result = _run_drift_analysis(ref_df, curr_df, target_column)

        # Add split info
        result["split_info"] = {
            "total_rows": len(df),
            "reference_rows": len(ref_df),
            "current_rows": len(curr_df),
            "split_ratio": split_ratio,
        }

        return result

    except Exception as e:
        print("🔥 SINGLE DRIFT ERROR:", e)
        import traceback
        traceback.print_exc()
        return {"error": str(e)}


# ============================================================
# DUAL-CSV DRIFT DETECTION (ORIGINAL — PRESERVED)
# ============================================================
@app.post("/detect-drift")
async def detect_drift(
    reference_file: UploadFile = File(...),
    current_file: UploadFile = File(...),
    target_column: Optional[str] = Form(None),
):
    try:
        ensure_dirs()
        ref_df = clean_dataframe(pd.read_csv(reference_file.file))
        curr_df = clean_dataframe(pd.read_csv(current_file.file))

        return _run_drift_analysis(ref_df, curr_df, target_column)

    except Exception as e:
        print("🔥 DRIFT ERROR:", e)
        import traceback
        traceback.print_exc()
        return {"error": str(e)}


# ============================================================
# MANUAL RETRAIN
# ============================================================
@app.post("/retrain-model")
async def retrain_model(
    file: UploadFile = File(...),
    target_column: Optional[str] = Form(None),
):
    try:
        ensure_dirs()
        df = pd.read_csv(file.file)

        if target_column is None:
            for candidate in ["close", "target", "label", "y", "Close", "Target", "price", "Price"]:
                if candidate in df.columns:
                    target_column = candidate
                    break

        if target_column is None or target_column not in df.columns:
            return {"error": f"Target column '{target_column}' not found. Available: {list(df.columns)}"}

        try:
            X, y, preprocessor, task_type, feature_info = prepare_data(df, target_column)
            pipeline, metrics, model_name = train_model(X, y, preprocessor, task_type)
            model_meta = save_model(pipeline, model_name)
        except Exception as data_err:
            return {"error": f"Failed to train model on this dataset. Details: {str(data_err)}"}

        # Exclude non-serializable items from feature_info
        safe_feature_info = {k: v for k, v in feature_info.items() if k != "label_encoder"}

        history = load_history()
        history.append({
            "timestamp": datetime.utcnow().isoformat(),
            "retrain_reason": "Manual retrain",
            "dataset_drift_detected": None,
            "psi_drift_detected": None,
            "ai_drift_detected": None,
            "model_drift_detected": None,
            "old_model_performance": None,
            "new_model_performance": metrics,
            "model_version": model_meta["model_version"],
            "model_type": model_meta["model_type"],
            "task_type": task_type,
            "target_column": target_column,
            "decision_reasoning": None,
            "drift_methods_used": None,
        })
        save_history(history)

        return {
            "status": "Model retrained successfully",
            "model_performance": metrics,
            "model_type": model_name,
            "model_version": model_meta["model_version"],
            "task_type": task_type,
            "feature_info": safe_feature_info,
        }

    except Exception as e:
        import traceback
        traceback.print_exc()
        return {"error": str(e)}


# ============================================================
# NEW: AI DRIFT EXPLANATION GENERATOR
# ============================================================
@app.post("/explain-drift-ai")
async def explain_drift_ai(drift_data: dict):
    """Generates a human-like explanation of statistical drift"""
    try:
        report = drift_data.get("dataset_drift_report", {})
        psi = drift_data.get("psi_report", {})
        ai = drift_data.get("ai_drift_result", {})
        
        drifted_features = []
        for col, info in report.items():
            if info.get("dataset_drift_detected"):
                drifted_features.append(col)
                
        for col, info in psi.items():
            if info.get("psi_drift_detected") and col not in drifted_features:
                drifted_features.append(col)
                
        explanation = []
        explanation.append("### 🤖 Automated AI Drift Analysis\n")
        
        if not drifted_features and not ai.get("ai_drift_detected"):
            return {"explanation": "✅ I have analyzed the statistical distributions. **No significant data drift was detected** across any of the features. The model should continue to operate reliably under current market conditions."}

        explanation.append("⚠️ **Significant Drift Detected**\n")
        
        if drifted_features:
            feats = ", ".join([f"`{f}`" for f in drifted_features[:3]])
            if len(drifted_features) > 3:
                feats += f", and {len(drifted_features) - 3} others"
            explanation.append(f"I found severe statistical distribution shifts primarily driven by: {feats}.")
            explanation.append("This means the current production data looks fundamentally different from the baseline the model was trained on. For example, the underlying market conditions, user behavior, or sensor readings have structurally changed.")
            
        if ai.get("ai_drift_detected"):
            anomaly_pct = round(ai.get("anomaly_fraction", 0) * 100, 1)
            explanation.append(f"\nAdditionally, the **Isolation Forest AI** flagged {anomaly_pct}% of the new records as outright anomalies/outliers compared to the reference space.")
            
        explanation.append("\n**Recommended Action:**")
        explanation.append("The model's internal logic is mapped to an outdated reality. **Immediate retraining is strongly recommended** using this new dataset to recalibrate its decision boundaries.")
        
        return {"explanation": "\n".join(explanation)}
        
    except Exception as e:
        return {"error": f"Failed to generate explanation: {str(e)}"}


# ============================================================
# SHAP EXPLAINABILITY (FIXED — BUG #4)
# ============================================================
@app.post("/explain")
async def explain_model(
    file: UploadFile = File(...),
    target_column: Optional[str] = Form(None),
):
    """SHAP-based explainability — fixed to handle legacy models and mismatched schema"""
    try:
        model = load_model()
        if model is None:
            return {"error": "No trained model found. Please train a model first via the Retraining page."}

        # BUGFIX: Check if model is a Pipeline
        if not hasattr(model, "named_steps"):
            return {
                "error": "Current model is incompatible (legacy format). Please retrain the model first."
            }

        df = pd.read_csv(file.file)

        if target_column is None:
            for candidate in ["close", "target", "label", "y", "Close", "Target", "price", "Price"]:
                if candidate in df.columns:
                    target_column = candidate
                    break

        if target_column is None or target_column not in df.columns:
            return {"error": f"Target column '{target_column}' not found. Available: {list(df.columns)}"}

        try:
            X, y, _, task_type, feature_info = prepare_data(df, target_column)
        except Exception as clean_err:
            return {"error": f"Dataset parsing failed: {str(clean_err)}"}

        # Get feature names correctly from the ColumnTransformer
        preprocessor = model.named_steps["preprocessor"]
        feature_names = []
        for name, trans, cols in preprocessor.transformers_:
            if name == "remainder" and trans == "drop":
                continue
            if isinstance(cols, list):
                feature_names.extend(cols)
            elif isinstance(cols, str):
                feature_names.append(cols)

        # 2) Align features strictly to what the model expects
        missing_from_upload = set(feature_names) - set(X.columns)
        if missing_from_upload:
            return {"error": f"Dataset mismatch! Missing required features: {list(missing_from_upload)}"}

        try:
            X_aligned = X[feature_names]
            X_transformed = preprocessor.transform(X_aligned)
        except Exception as transform_err:
            return {"error": f"Data transformation failed: {str(transform_err)}"}

        actual_model = model.named_steps["model"]

        try:
            import shap

            explainer = shap.TreeExplainer(actual_model)
            shap_values = explainer.shap_values(X_transformed)

            # Global feature importance (mean |SHAP|)
            if isinstance(shap_values, list):
                # For multi-class, we take the mean across all classes for global importance
                mean_shap = np.mean([np.abs(sv).mean(axis=0) for sv in shap_values], axis=0)
            else:
                mean_shap = np.abs(shap_values).mean(axis=0)

            importance = {}
            for i, fname in enumerate(feature_names):
                if i < len(mean_shap):
                    importance[fname] = round(float(mean_shap[i]), 6)

            importance = dict(sorted(importance.items(), key=lambda x: x[1], reverse=True))

            # Per-prediction explanation (first 5 samples)
            sample_explanations = []
            n_samples = min(5, len(X_transformed))
            
            # For multi-class, we focus on the SHAP values of the PREDICTED class for each sample
            preds = actual_model.predict(X_transformed)

            for i in range(n_samples):
                sample = {}
                if isinstance(shap_values, list):
                    # Multi-class: get SHAP values for the predicted class 'preds[i]'
                    predicted_class_idx = int(preds[i])
                    if predicted_class_idx < len(shap_values):
                        sv = shap_values[predicted_class_idx][i]
                    else:
                        sv = shap_values[0][i] # Fallback
                else:
                    sv = shap_values[i]

                for j, fname in enumerate(feature_names):
                    if j < len(sv):
                        sample[fname] = round(float(sv[j]), 6)

                sample_explanations.append(sample)

            return {
                "feature_importance": importance,
                "sample_explanations": sample_explanations,
                "task_type": task_type,
                "n_features": len(feature_names),
                "feature_names": feature_names,
            }

        except ImportError:
            return {"error": "SHAP library not installed. Run: pip install shap"}

    except Exception as e:
        import traceback
        traceback.print_exc()
        return {"error": str(e)}


# ============================================================
# SYSTEM STATUS
# ============================================================
@app.get("/system-status")
async def system_status():
    try:
        history = load_history()
        model = load_model()

        status = {
            "model_loaded": model is not None,
            "model_is_pipeline": hasattr(model, "named_steps") if model else False,
            "total_retrain_events": len(history),
            "last_event": history[-1] if history else None,
        }

        drift_events = sum(
            1 for h in history
            if h.get("dataset_drift_detected") or h.get("model_drift_detected")
        )
        status["total_drift_events"] = drift_events

        if history:
            latest = history[-1]
            status["latest_model_version"] = latest.get("model_version")
            status["latest_model_type"] = latest.get("model_type")
            status["latest_task_type"] = latest.get("task_type")
            status["latest_performance"] = latest.get("new_model_performance")

        return status

    except Exception as e:
        return {"error": str(e)}
