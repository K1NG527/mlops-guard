# ============================================================
# drift_ai.py — Advanced Drift Detection (PSI + Isolation Forest)
# NEW MODULE: Extends existing KS test with AI-based methods
# ============================================================

import numpy as np
import pandas as pd
from sklearn.ensemble import IsolationForest


# -----------------------
# PSI (Population Stability Index)
# -----------------------
def compute_psi(reference: np.ndarray, current: np.ndarray, bins: int = 10) -> float:
    """
    # NEW: Compute PSI for a single feature
    PSI > 0.1 = slight shift, PSI > 0.2 = significant drift
    """
    # Create bin edges from reference distribution
    ref_clean = reference[~np.isnan(reference)]
    curr_clean = current[~np.isnan(current)]

    if len(ref_clean) < 2 or len(curr_clean) < 2:
        return 0.0

    # Create equal-frequency bins from reference
    try:
        _, bin_edges = np.histogram(ref_clean, bins=bins)
    except Exception:
        return 0.0

    # Count proportions in each bin
    ref_counts = np.histogram(ref_clean, bins=bin_edges)[0]
    curr_counts = np.histogram(curr_clean, bins=bin_edges)[0]

    # Convert to proportions (avoid zero)
    ref_pct = (ref_counts + 1) / (len(ref_clean) + bins)
    curr_pct = (curr_counts + 1) / (len(curr_clean) + bins)

    # PSI formula
    psi = np.sum((curr_pct - ref_pct) * np.log(curr_pct / ref_pct))
    return float(psi)


def compute_psi_report(ref_df: pd.DataFrame, curr_df: pd.DataFrame) -> dict:
    """
    # NEW: Compute PSI for all numeric columns
    Returns { col: { psi_value, psi_drift_detected } }
    """
    PSI_THRESHOLD = 0.2
    report = {}

    common_cols = list(set(ref_df.columns).intersection(curr_df.columns))

    for col in common_cols:
        if pd.api.types.is_numeric_dtype(ref_df[col]):
            psi_val = compute_psi(
                ref_df[col].values,
                curr_df[col].values,
            )
            report[col] = {
                "psi_value": round(psi_val, 6),
                "psi_drift_detected": bool(psi_val > PSI_THRESHOLD),
            }

    return report


# -----------------------
# ISOLATION FOREST DRIFT
# -----------------------
def detect_ai_drift(
    ref_df: pd.DataFrame,
    curr_df: pd.DataFrame,
    contamination: float = 0.1,
    anomaly_threshold: float = 0.15,
) -> dict:
    """
    # NEW: AI-based drift detection using Isolation Forest
    1. Train Isolation Forest on reference (numeric cols only)
    2. Score current data
    3. If anomaly fraction > threshold → drift detected
    """
    # Get common numeric columns
    common_cols = list(set(ref_df.columns).intersection(curr_df.columns))
    numeric_cols = [
        c for c in common_cols
        if pd.api.types.is_numeric_dtype(ref_df[c])
        and pd.api.types.is_numeric_dtype(curr_df[c])
    ]

    if not numeric_cols:
        return {
            "ai_drift_detected": False,
            "anomaly_fraction": 0.0,
            "method": "IsolationForest",
            "error": "No common numeric columns for AI drift detection",
        }

    # Prepare data (drop NaN rows)
    ref_numeric = ref_df[numeric_cols].dropna()
    curr_numeric = curr_df[numeric_cols].dropna()

    if len(ref_numeric) < 10 or len(curr_numeric) < 5:
        return {
            "ai_drift_detected": False,
            "anomaly_fraction": 0.0,
            "method": "IsolationForest",
            "error": "Not enough data for AI drift detection",
        }

    # Train Isolation Forest on reference data
    iso_forest = IsolationForest(
        contamination=contamination,
        random_state=42,
        n_estimators=100,
    )
    iso_forest.fit(ref_numeric)

    # Predict anomalies in current data (-1 = anomaly, 1 = normal)
    predictions = iso_forest.predict(curr_numeric)
    anomaly_count = int(np.sum(predictions == -1))
    anomaly_fraction = float(anomaly_count / len(predictions))

    return {
        "ai_drift_detected": bool(anomaly_fraction > anomaly_threshold),
        "anomaly_fraction": round(anomaly_fraction, 4),
        "anomaly_count": anomaly_count,
        "total_samples": len(predictions),
        "threshold_used": anomaly_threshold,
        "method": "IsolationForest",
    }
