import pandas as pd
import numpy as np
import sys
import os

# Add backend to path
sys.path.append(os.path.join(os.getcwd(), "backend"))

from preprocessing import prepare_data, detect_schema, clean_dataframe

def test_small_dataset_id_detection():
    print("Testing small dataset ID detection...")
    # 5 rows, 'ActualFeature' is monotonic and unique but it's the only feature.
    # It SHOULD NOT be skipped as an ID.
    data = {
        "ActualFeature": [10, 20, 30, 40, 50],
        "Target": [0, 1, 0, 1, 0]
    }
    df = pd.DataFrame(data)
    
    schema = detect_schema(df)
    print(f"Detected numeric: {schema['numerical_columns']}")
    print(f"Detected ID: {schema['id_columns']}")
    
    assert "ActualFeature" in schema["numerical_columns"], "ActualFeature should be numeric, not ID!"
    assert "ActualFeature" not in schema["id_columns"]
    print("✅ Small dataset ID detection passed.")

def test_large_dataset_real_id():
    print("Testing large dataset REAL ID detection...")
    # 20 rows, 'row_id' is unique and monotonic. SHOULD be skipped.
    data = {
        "row_id": list(range(20)),
        "Feature1": np.random.randn(20),
        "Target": np.random.randint(0, 2, 20)
    }
    df = pd.DataFrame(data)
    schema = detect_schema(df)
    print(f"Detected ID: {schema['id_columns']}")
    assert "row_id" in schema["id_columns"], "row_id should be detected as ID!"
    print("✅ Large dataset REAL ID detection passed.")

def test_messy_cleaning():
    print("Testing messy cleaning...")
    # Metadata rows at start/end
    data = [
        ["METADATA", "HEADER", "INFO"],
        ["Feature", "Target", "Dummy"],
        ["1.5", "10", "A"],
        ["2.5", "20", "B"],
        ["3.5", "30", "C"],
        ["4.5", "40", "D"],
        ["5.5", "50", "E"],
        ["6.5", "60", "F"],
        [np.nan, np.nan, np.nan], # Empty row
        ["FOOTER", "TEXT", "HERE"]
    ]
    df = pd.DataFrame(data[1:], columns=data[1]) # Simplify for test
    df_clean = clean_dataframe(df)
    print(f"Cleaned rows: {len(df_clean)}")
    # Should have coerced the first column to numeric and dropped the empty row
    # Note: 'FOOTER' row will stay but might have NaNs for numeric cols
    X, y, _, _, _ = prepare_data(df_clean, "Target")
    print(f"Final feature count: {len(X.columns)}")
    print("✅ Messy cleaning passed.")

if __name__ == "__main__":
    try:
        test_small_dataset_id_detection()
        test_large_dataset_real_id()
        test_messy_cleaning()
        print("\nAll backend stability tests PASSED! 🚀")
    except Exception as e:
        print(f"\n❌ Tests FAILED: {str(e)}")
        import traceback
        traceback.print_exc()
        sys.exit(1)
