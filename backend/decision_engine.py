# ============================================================
# decision_engine.py — Smart Retraining Decision Logic
# NEW MODULE: Replaces hardcoded RMSE/R² thresholds
# ============================================================

import json
import os
import numpy as np
from typing import Optional


HISTORY_PATH = "history/model_history.json"
ROLLING_WINDOW = 5  # Last N models to consider


# -----------------------
# LOAD HISTORY
# -----------------------
def _load_history() -> list:
    """Load model history from JSON"""
    if not os.path.exists(HISTORY_PATH):
        return []
    with open(HISTORY_PATH, "r") as f:
        return json.load(f)


# -----------------------
# EXTRACT METRIC SERIES
# -----------------------
def _extract_metric_series(history: list, metric_key: str) -> list:
    """
    # NEW: Extract a specific metric from history entries
    Handles both old (flat) and new (nested) performance formats
    """
    values = []
    for entry in history:
        perf = entry.get("new_model_performance") or entry.get("old_model_performance")
        if perf and metric_key in perf:
            values.append(perf[metric_key])
    return values


# -----------------------
# ROLLING AVERAGE
# -----------------------
def _rolling_stats(values: list, window: int = ROLLING_WINDOW):
    """# NEW: Compute rolling mean and std over last N values"""
    if not values:
        return None, None
    recent = values[-window:]
    return float(np.mean(recent)), float(np.std(recent))


# -----------------------
# SMART DECISION
# -----------------------
def should_retrain(
    current_metrics: Optional[dict],
    task_type: str = "regression",
    dataset_drift_detected: bool = False,
    ai_drift_detected: bool = False,
) -> dict:
    """
    # NEW: Intelligent retraining decision engine
    Replaces hardcoded thresholds with adaptive logic:

    1. If no history → retrain (first model)
    2. Compare current metrics against rolling average ± 1 std dev
    3. Factor in drift detection signals
    4. Return structured decision with reasoning
    """
    history = _load_history()
    reasons = []
    evidence = {}

    # -------------------------------------------
    # CASE 1: No history or no current metrics
    # -------------------------------------------
    if not history:
        return {
            "should_retrain": True,
            "confidence": "HIGH",
            "reason": "No previous model found → training initial model",
            "reasons": ["No model history exists"],
            "evidence": {},
        }

    if current_metrics is None:
        return {
            "should_retrain": True,
            "confidence": "HIGH",
            "reason": "No current model exists → training new model",
            "reasons": ["Current model could not be evaluated"],
            "evidence": {},
        }

    # -------------------------------------------
    # CASE 2: Adaptive threshold check
    # -------------------------------------------
    if task_type == "regression":
        # Check R2 drop
        r2_series = _extract_metric_series(history, "R2")
        r2_mean, r2_std = _rolling_stats(r2_series)

        if r2_mean is not None and "R2" in current_metrics:
            r2_threshold = r2_mean - max(r2_std or 0.05, 0.05)
            evidence["R2_current"] = current_metrics["R2"]
            evidence["R2_rolling_mean"] = round(r2_mean, 4)
            evidence["R2_threshold"] = round(r2_threshold, 4)

            if current_metrics["R2"] < r2_threshold:
                reasons.append(
                    f"R² ({current_metrics['R2']:.4f}) dropped below adaptive threshold ({r2_threshold:.4f})"
                )

        # Check RMSE spike
        rmse_series = _extract_metric_series(history, "RMSE")
        rmse_mean, rmse_std = _rolling_stats(rmse_series)

        if rmse_mean is not None and "RMSE" in current_metrics:
            rmse_threshold = rmse_mean + max(rmse_std or 0.5, 0.5)
            evidence["RMSE_current"] = current_metrics["RMSE"]
            evidence["RMSE_rolling_mean"] = round(rmse_mean, 4)
            evidence["RMSE_threshold"] = round(rmse_threshold, 4)

            if current_metrics["RMSE"] > rmse_threshold:
                reasons.append(
                    f"RMSE ({current_metrics['RMSE']:.4f}) exceeded adaptive threshold ({rmse_threshold:.4f})"
                )

    else:  # classification
        # Check Accuracy drop
        acc_series = _extract_metric_series(history, "Accuracy")
        acc_mean, acc_std = _rolling_stats(acc_series)

        if acc_mean is not None and "Accuracy" in current_metrics:
            acc_threshold = acc_mean - max(acc_std or 0.05, 0.05)
            evidence["Accuracy_current"] = current_metrics["Accuracy"]
            evidence["Accuracy_rolling_mean"] = round(acc_mean, 4)
            evidence["Accuracy_threshold"] = round(acc_threshold, 4)

            if current_metrics["Accuracy"] < acc_threshold:
                reasons.append(
                    f"Accuracy ({current_metrics['Accuracy']:.4f}) dropped below adaptive threshold ({acc_threshold:.4f})"
                )

        # Check F1 drop
        f1_series = _extract_metric_series(history, "F1")
        f1_mean, f1_std = _rolling_stats(f1_series)

        if f1_mean is not None and "F1" in current_metrics:
            f1_threshold = f1_mean - max(f1_std or 0.05, 0.05)
            evidence["F1_current"] = current_metrics["F1"]
            evidence["F1_rolling_mean"] = round(f1_mean, 4)
            evidence["F1_threshold"] = round(f1_threshold, 4)

            if current_metrics["F1"] < f1_threshold:
                reasons.append(
                    f"F1 ({current_metrics['F1']:.4f}) dropped below adaptive threshold ({f1_threshold:.4f})"
                )

    # -------------------------------------------
    # CASE 3: Factor in drift signals
    # -------------------------------------------
    if dataset_drift_detected:
        reasons.append("Dataset drift detected (KS test / PSI)")
        evidence["dataset_drift"] = True

    if ai_drift_detected:
        reasons.append("AI-based drift detected (Isolation Forest)")
        evidence["ai_drift"] = True

    # -------------------------------------------
    # FINAL DECISION
    # -------------------------------------------
    should = len(reasons) > 0

    if len(reasons) >= 3:
        confidence = "HIGH"
    elif len(reasons) >= 1:
        confidence = "MEDIUM"
    else:
        confidence = "LOW"

    return {
        "should_retrain": should,
        "confidence": confidence,
        "reason": "; ".join(reasons) if reasons else "Model performance is stable",
        "reasons": reasons,
        "evidence": evidence,
    }


# -----------------------
# COMPARE MODELS
# -----------------------
def is_new_model_better(old_metrics: Optional[dict], new_metrics: dict, task_type: str) -> bool:
    """
    # NEW: Compare old vs new model to keep the best
    Self-healing: only save new model if it's actually better
    """
    if old_metrics is None:
        return True

    if task_type == "regression":
        # Higher R2 is better
        old_score = old_metrics.get("R2", -999)
        new_score = new_metrics.get("R2", -999)
        return new_score >= old_score
    else:
        # Higher Accuracy is better
        old_score = old_metrics.get("Accuracy", -999)
        new_score = new_metrics.get("Accuracy", -999)
        return new_score >= old_score
