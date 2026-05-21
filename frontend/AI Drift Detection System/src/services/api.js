import axios from "axios";

const API = axios.create({
  baseURL: "http://127.0.0.1:8000",
});

// Upload Dataset (Preview)
export const uploadDataset = (file) => {
  const formData = new FormData();
  formData.append("file", file);
  return API.post("/upload-dataset", formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });
};

// Analyze Dataset
export const analyzeDataset = (file) => {
  const formData = new FormData();
  formData.append("file", file);
  return API.post("/analyze-dataset", formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });
};

// NEW: Detect Schema (auto column types, target options)
export const detectSchema = (file) => {
  const formData = new FormData();
  formData.append("file", file);
  return API.post("/detect-schema", formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });
};

// Detect Drift (dual CSV — advanced mode)
export const detectDrift = (referenceFile, currentFile, targetColumn = null) => {
  const formData = new FormData();
  formData.append("reference_file", referenceFile);
  formData.append("current_file", currentFile);
  if (targetColumn) formData.append("target_column", targetColumn);
  return API.post("/detect-drift", formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });
};

// NEW: Detect Drift (single CSV — auto-split mode)
export const detectDriftSingle = (file, targetColumn = null, splitRatio = 0.7) => {
  const formData = new FormData();
  formData.append("file", file);
  if (targetColumn) formData.append("target_column", targetColumn);
  formData.append("split_ratio", splitRatio);
  return API.post("/detect-drift-single", formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });
};

// Retrain Model (with target column)
export const retrainModel = (file, targetColumn = null) => {
  const formData = new FormData();
  formData.append("file", file);
  if (targetColumn) formData.append("target_column", targetColumn);
  return API.post("/retrain-model", formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });
};

// SHAP Explainability
export const explainModel = (file, targetColumn = null) => {
  const formData = new FormData();
  formData.append("file", file);
  if (targetColumn) formData.append("target_column", targetColumn);
  return API.post("/explain", formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });
};

// NEW: AI Drift Explanation
export const explainDriftAi = (driftData) => {
  return API.post("/explain-drift-ai", driftData, {
    headers: { "Content-Type": "application/json" },
  });
};

// Model History
export const getModelHistory = () => API.get("/model-history");

// System Status
export const getSystemStatus = () => API.get("/system-status");
