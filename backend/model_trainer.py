# ============================================================
# model_trainer.py — XGBoost/LightGBM Model Training
# UPDATED: Added cross-validation, fixed classification params
# ============================================================

import os
import numpy as np
import joblib
from datetime import datetime

from sklearn.pipeline import Pipeline
from sklearn.model_selection import cross_val_score
from sklearn.metrics import (
    r2_score, mean_absolute_error, mean_squared_error,
    accuracy_score, f1_score, precision_score, recall_score,
)

# -----------------------
# MODEL IMPORTS
# -----------------------
try:
    from xgboost import XGBRegressor, XGBClassifier
    XGBOOST_AVAILABLE = True
except ImportError:
    XGBOOST_AVAILABLE = False

try:
    from lightgbm import LGBMRegressor, LGBMClassifier
    LIGHTGBM_AVAILABLE = True
except ImportError:
    LIGHTGBM_AVAILABLE = False


# -----------------------
# PATHS
# -----------------------
MODEL_DIR = "models"
LATEST_MODEL_PATH = os.path.join(MODEL_DIR, "latest_model.pkl")


# -----------------------
# MODEL VERSION COUNTER
# -----------------------
_model_version = 0


def _next_version() -> int:
    """Auto-increment model version"""
    global _model_version
    _model_version += 1
    return _model_version


def init_version_from_history(history: list):
    """Initialize version counter from existing history"""
    global _model_version
    _model_version = len(history)


# -----------------------
# METRICS
# -----------------------
def calculate_regression_metrics(y_true, y_pred) -> dict:
    """Compute regression metrics"""
    return {
        "R2": float(r2_score(y_true, y_pred)),
        "MAE": float(mean_absolute_error(y_true, y_pred)),
        "RMSE": float(np.sqrt(mean_squared_error(y_true, y_pred))),
    }


def calculate_classification_metrics(y_true, y_pred) -> dict:
    """Compute classification metrics"""
    avg = "weighted" if len(set(y_true)) > 2 else "binary"
    return {
        "Accuracy": float(accuracy_score(y_true, y_pred)),
        "F1": float(f1_score(y_true, y_pred, average=avg, zero_division=0)),
        "Precision": float(precision_score(y_true, y_pred, average=avg, zero_division=0)),
        "Recall": float(recall_score(y_true, y_pred, average=avg, zero_division=0)),
    }


def calculate_metrics(y_true, y_pred, task_type: str) -> dict:
    """Route to correct metric set based on task type"""
    if task_type == "classification":
        return calculate_classification_metrics(y_true, y_pred)
    return calculate_regression_metrics(y_true, y_pred)


# -----------------------
# MODEL SELECTION (UPDATED — FIXES BUG #3)
# -----------------------
def _get_model(task_type: str):
    """
    Auto-select model based on task type + availability
    Priority: XGBoost → LightGBM → raise error
    UPDATED: Removed deprecated use_label_encoder param
    """
    model_name = "XGBoost"

    if task_type == "regression":
        if XGBOOST_AVAILABLE:
            model = XGBRegressor(
                n_estimators=100,
                max_depth=6,
                learning_rate=0.1,
                random_state=42,
                verbosity=0,
            )
        elif LIGHTGBM_AVAILABLE:
            model = LGBMRegressor(
                n_estimators=100,
                max_depth=6,
                learning_rate=0.1,
                random_state=42,
                verbose=-1,
            )
            model_name = "LightGBM"
        else:
            raise ImportError("Neither XGBoost nor LightGBM is installed")

    else:  # classification
        if XGBOOST_AVAILABLE:
            # BUGFIX: removed deprecated use_label_encoder
            model = XGBClassifier(
                n_estimators=100,
                max_depth=6,
                learning_rate=0.1,
                random_state=42,
                verbosity=0,
                eval_metric="logloss",
            )
        elif LIGHTGBM_AVAILABLE:
            model = LGBMClassifier(
                n_estimators=100,
                max_depth=6,
                learning_rate=0.1,
                random_state=42,
                verbose=-1,
            )
            model_name = "LightGBM"
        else:
            raise ImportError("Neither XGBoost nor LightGBM is installed")

    return model, model_name


# -----------------------
# TRAIN MODEL (UPDATED — Added cross-validation)
# -----------------------
def train_model(X, y, preprocessor, task_type: str):
    """
    UPDATED:
    - Uses XGBoost/LightGBM
    - Wraps preprocessor + model into sklearn Pipeline
    - Adds 3-fold cross-validation scores
    - Returns (pipeline, metrics, model_name)
    """
    if len(X) < 5:
        raise ValueError("Not enough valid rows to train model (need ≥5)")

    model, model_name = _get_model(task_type)

    # Build full pipeline: preprocessing → model
    full_pipeline = Pipeline([
        ("preprocessor", preprocessor),
        ("model", model),
    ])

    full_pipeline.fit(X, y)

    preds = full_pipeline.predict(X)
    metrics = calculate_metrics(y, preds, task_type)

    # NEW: Cross-validation (3-fold, only if enough data)
    cv_scores = None
    if len(X) >= 15:
        try:
            scoring = "r2" if task_type == "regression" else "accuracy"
            cv = cross_val_score(full_pipeline, X, y, cv=3, scoring=scoring)
            cv_scores = {
                "cv_mean": float(np.mean(cv)),
                "cv_std": float(np.std(cv)),
                "cv_scores": [float(s) for s in cv],
            }
            metrics["cv_score"] = cv_scores
        except Exception as cv_err:
            print(f"⚠️ CV warning: {cv_err}")

    return full_pipeline, metrics, model_name


# -----------------------
# SAVE / LOAD MODEL
# -----------------------
def save_model(pipeline, model_name: str = "XGBoost") -> dict:
    """Saves with versioning — both versioned file and latest_model.pkl"""
    os.makedirs(MODEL_DIR, exist_ok=True)

    version = _next_version()
    timestamp = datetime.utcnow().strftime("%Y%m%d_%H%M%S")
    versioned_path = os.path.join(MODEL_DIR, f"model_v{version}_{timestamp}.pkl")

    # Save versioned copy
    joblib.dump(pipeline, versioned_path)

    # Save as latest
    joblib.dump(pipeline, LATEST_MODEL_PATH)

    return {
        "model_version": version,
        "model_type": model_name,
        "versioned_path": versioned_path,
        "timestamp": timestamp,
    }


def load_model():
    """Load latest model pipeline"""
    if not os.path.exists(LATEST_MODEL_PATH):
        return None
    return joblib.load(LATEST_MODEL_PATH)
