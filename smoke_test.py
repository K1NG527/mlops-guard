import requests
import os

BASE_URL = "http://127.0.0.1:8000"

def test_upload():
    print("Testing /upload-dataset...")
    csv_content = "col1,col2,col3\n1,2,3\n4,5,6\n7,8,9\n10,11,12\n13,14,15\n16,17,18\n"
    with open("temp_test.csv", "w") as f:
        f.write(csv_content)
    
    with open("temp_test.csv", "rb") as f:
        files = {"file": f}
        r = requests.post(f"{BASE_URL}/upload-dataset", files=files)
        print(f"Status: {r.status_code}")
        print(f"Response: {r.json()}")
        assert r.status_code == 200
        assert "preview" in r.json()

def test_detect_schema():
    print("\nTesting /detect-schema...")
    with open("temp_test.csv", "rb") as f:
        files = {"file": f}
        r = requests.post(f"{BASE_URL}/detect-schema", files=files)
        print(f"Status: {r.status_code}")
        print(f"Response: {r.json()}")
        assert r.status_code == 200
        assert "numerical_columns" in r.json()

if __name__ == "__main__":
    try:
        test_upload()
        test_detect_schema()
        print("\n✅ Backend smoke tests PASSED!")
    except Exception as e:
        print(f"\n❌ Backend smoke tests FAILED: {str(e)}")
    finally:
        if os.path.exists("temp_test.csv"):
            os.remove("temp_test.csv")
