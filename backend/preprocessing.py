# ============================================================
# preprocessing.py — Dataset-Agnostic Preprocessing Pipeline
# UPDATED: Added data cleaning, LabelEncoder, schema detection
# ============================================================

import pandas as pd
import numpy as np

from sklearn.pipeline import Pipeline
from sklearn.compose import ColumnTransformer
from sklearn.impute import SimpleImputer
from sklearn.preprocessing import StandardScaler, OrdinalEncoder, LabelEncoder


# -----------------------
# DATA CLEANING (NEW — FIXES BUG #2)
# -----------------------
def clean_dataframe(df: pd.DataFrame) -> pd.DataFrame:
    """
    # NEW: Auto-clean messy CSVs (like sp500.csv)
    1. Try to coerce string columns that look numeric
    2. Drop rows that are clearly metadata headers/footers
    3. Reset index
    """
    df = df.copy()

    for col in df.columns:
        if pd.api.types.is_string_dtype(df[col]) or df[col].dtype == object:
            # Try converting string column to numeric
            converted = pd.to_numeric(df[col], errors="coerce")
            
            non_null_original = df[col].dropna().shape[0]
            non_null_converted = converted.dropna().shape[0]

            if non_null_original > 0 and (non_null_converted / non_null_original) > 0.5:
                df[col] = converted

    # BUGFIX: Be more conservative with dropping rows. 
    # Only drop if the row is effectively empty across ALL columns that are features
    # (i.e., ignore rows that are 100% NaN)
    df = df.dropna(how="all")

    df = df.reset_index(drop=True)
    return df


# -----------------------
# TASK TYPE DETECTION (UPDATED — FIXES BUG #2)
# -----------------------
def detect_task_type(y: pd.Series) -> str:
    """
    # UPDATED: More robust task type detection
    - String dtype → classification
    - ≤20 unique values AND integer-like → classification
    - Otherwise → regression
    """
    if not pd.api.types.is_numeric_dtype(y):
        return "classification"

    n_unique = y.nunique()
    # Only classify as classification if few unique values AND they look like labels
    if n_unique <= 20 and n_unique < len(y) * 0.05:
        return "classification"

    return "regression"


# -----------------------
# COLUMN DETECTION
# -----------------------
def detect_column_types(df: pd.DataFrame, target_column: str = None):
    """
    # UPDATED: Auto-detect numeric vs categorical, excluding target + ID columns
    # Also handles datetime columns by converting to numeric ordinal
    Returns (numeric_cols, categorical_cols)
    """
    exclude = set()
    if target_column:
        exclude.add(target_column)

    feature_cols = [c for c in df.columns if c not in exclude]

    numeric_cols = []
    categorical_cols = []

    for col in feature_cols:
        col_lower = str(col).lower()
        is_id_name = any(word in col_lower for word in ["id", "uuid", "index", "pk"])

        if pd.api.types.is_numeric_dtype(df[col]):
            # BUGFIX: Skip likely ID columns only if we have enough data to be sure 
            # AND the name suggests it's an ID.
            if len(df) > 10 and df[col].nunique() == len(df) and pd.api.types.is_integer_dtype(df[col]) and is_id_name:
                continue  # Skip ID-like columns
            numeric_cols.append(col)
        elif pd.api.types.is_datetime64_any_dtype(df[col]):
            # Convert datetime to numeric ordinal for ML
            df[col] = pd.to_numeric(df[col])
            numeric_cols.append(col)
        else:
            # Try to parse as datetime
            try:
                parsed = pd.to_datetime(df[col], errors="coerce")
                valid_ratio = parsed.notna().sum() / max(len(parsed), 1)
                if valid_ratio > 0.5:
                    # Convert to numeric (days since epoch)
                    df[col] = (parsed - pd.Timestamp("1970-01-01")).dt.total_seconds() / 86400
                    numeric_cols.append(col)
                    continue
            except Exception:
                pass

            # Categorical: allow up to 100 unique values
            if df[col].nunique() <= 100:
                categorical_cols.append(col)

    # FALLBACK: If no features found, be more lenient
    if not numeric_cols and not categorical_cols:
        for col in feature_cols:
            if pd.api.types.is_numeric_dtype(df[col]):
                numeric_cols.append(col)
            elif pd.api.types.is_string_dtype(df[col]) or df[col].dtype == object:
                categorical_cols.append(col)

    return numeric_cols, categorical_cols


# -----------------------
# SCHEMA DETECTION (NEW)
# -----------------------
def detect_schema(df: pd.DataFrame) -> dict:
    """
    # NEW: Returns full schema analysis of a dataset
    Used by /detect-schema endpoint
    """
    df_clean = clean_dataframe(df)

    numeric_cols = []
    categorical_cols = []
    datetime_cols = []
    id_cols = []

    for col in df_clean.columns:
        col_lower = str(col).lower()
        is_id_name = any(word in col_lower for word in ["id", "uuid", "index", "pk"])

        if pd.api.types.is_numeric_dtype(df_clean[col]):
            # BUGFIX: Check if it's an ID column (more robustly)
            if (len(df_clean) > 10 and df_clean[col].nunique() == len(df_clean) and
                    pd.api.types.is_integer_dtype(df_clean[col]) and is_id_name):
                id_cols.append(col)
            else:
                numeric_cols.append(col)
        elif pd.api.types.is_datetime64_any_dtype(df_clean[col]):
            datetime_cols.append(col)
        else:
            # Try parsing as datetime
            try:
                pd.to_datetime(df_clean[col].head(10), errors="raise")
                datetime_cols.append(col)
            except (ValueError, TypeError):
                categorical_cols.append(col)

    # Target candidates: numeric columns (for regression) or low-cardinality columns
    target_options = numeric_cols + [
        c for c in categorical_cols if df_clean[c].nunique() <= 50
    ]

    return {
        "columns": list(df_clean.columns),
        "numerical_columns": numeric_cols,
        "categorical_columns": categorical_cols,
        "datetime_columns": datetime_cols,
        "id_columns": id_cols,
        "target_options": target_options,
        "rows": len(df_clean),
        "total_columns": len(df_clean.columns),
        "dtypes": {col: str(dtype) for col, dtype in df_clean.dtypes.items()},
        "missing_values": df_clean.isnull().sum().to_dict(),
        "sample_values": {
            col: df_clean[col].dropna().head(3).tolist()
            for col in df_clean.columns
        },
    }


# -----------------------
# BUILD PREPROCESSING PIPELINE
# -----------------------
def build_pipeline(numeric_cols: list, categorical_cols: list) -> ColumnTransformer:
    """
    Scikit-learn ColumnTransformer for mixed-type data
    - Numeric: impute median → scale
    - Categorical: impute mode → ordinal encode
    """
    transformers = []

    if numeric_cols:
        numeric_pipeline = Pipeline([
            ("imputer", SimpleImputer(strategy="median")),
            ("scaler", StandardScaler()),
        ])
        transformers.append(("num", numeric_pipeline, numeric_cols))

    if categorical_cols:
        categorical_pipeline = Pipeline([
            ("imputer", SimpleImputer(strategy="most_frequent")),
            ("encoder", OrdinalEncoder(handle_unknown="use_encoded_value", unknown_value=-1)),
        ])
        transformers.append(("cat", categorical_pipeline, categorical_cols))

    return ColumnTransformer(
        transformers=transformers,
        remainder="drop",
    )


# -----------------------
# PREPARE DATA (UPDATED — FIXES BUG #2)
# -----------------------
def prepare_data(df: pd.DataFrame, target_column: str):
    """
    # UPDATED: Full data preparation with cleaning and label encoding
    Returns X, y, preprocessor, task_type, feature_info
    """
    if target_column not in df.columns:
        raise ValueError(f"Target column '{target_column}' not found in dataset")

    # BUGFIX: Clean the dataframe first (handles messy CSVs)
    df = clean_dataframe(df)

    # Drop rows where target is missing
    df = df.dropna(subset=[target_column]).copy()

    if len(df) < 5:
        raise ValueError(f"Not enough valid rows after cleaning (got {len(df)}, need ≥5)")

    y = df[target_column]
    task_type = detect_task_type(y)

    # BUGFIX: Label-encode classification targets
    label_encoder = None
    if task_type == "classification":
        label_encoder = LabelEncoder()
        y = pd.Series(label_encoder.fit_transform(y.astype(str)), index=y.index)

    numeric_cols, categorical_cols = detect_column_types(df, target_column)

    if not numeric_cols and not categorical_cols:
        raise ValueError("No usable feature columns found in dataset")

    X = df[numeric_cols + categorical_cols]

    preprocessor = build_pipeline(numeric_cols, categorical_cols)

    return X, y, preprocessor, task_type, {
        "numeric_cols": numeric_cols,
        "categorical_cols": categorical_cols,
        "target_column": target_column,
        "task_type": task_type,
        "n_samples": len(X),
        "label_encoder": label_encoder,  # NEW: for inverse transform if needed
    }
