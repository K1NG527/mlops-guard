// ============================================================
// Retraining.jsx — Dark Mode Interactive UI
// ============================================================

import { useState } from "react";
import Papa from "papaparse";
import { retrainModel } from "../services/api";
import { motion, AnimatePresence } from "framer-motion";
import CloudUploadIcon from '@mui/icons-material/CloudUpload';

// 3D Card Animation variants
const cardVariants = {
  hidden: { opacity: 0, y: 40, scale: 0.95 },
  visible: { 
    opacity: 1, y: 0, scale: 1,
    transition: { type: "spring", stiffness: 200, damping: 20 }
  },
  hover: { 
    scale: 1.02, 
    rotateX: 2, 
    rotateY: -2, 
    boxShadow: "0px 25px 50px rgba(0,0,0,0.3)",
    transition: { type: "spring", stiffness: 300 }
  }
};

const Card = ({ title, children, highlight }) => (
  <motion.div
    variants={cardVariants}
    initial="hidden" animate="visible" whileHover="hover"
    style={{
      background: highlight ? "rgba(30, 58, 138, 0.4)" : "rgba(30, 41, 59, 0.7)",
      backdropFilter: "blur(12px)",
      padding: "24px", borderRadius: "20px",
      boxShadow: "0px 8px 30px rgba(0,0,0,0.2)",
      border: highlight ? "1px solid rgba(59, 130, 246, 0.4)" : "1px solid rgba(255,255,255,0.1)",
      marginBottom: "24px", perspective: "1000px",
      width: "500px", maxWidth: "100%"
    }}
  >
    <h3 style={{ margin: "0 0 16px", fontSize: "18px", color: highlight ? "#93c5fd" : "#f8fafc" }}>{title}</h3>
    {children}
  </motion.div>
);

export default function Retraining() {
  const [file, setFile] = useState(null);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);

  const [columns, setColumns] = useState([]);
  const [targetColumn, setTargetColumn] = useState("");

  const handleFileSelect = (uploadedFile) => {
    setFile(uploadedFile);
    setResult(null); // BUGFIX: Clear old results when new file is selected

    Papa.parse(uploadedFile, {
      header: true,
      preview: 1,
      complete: (results) => {
        const cols = results.meta.fields || [];
        setColumns(cols);
        if (cols.length > 0) setTargetColumn(cols[cols.length - 1]);
      },
    });
  };

  const handleRetrain = async () => {
    if (!file) return;

    try {
      setLoading(true);
      const response = await retrainModel(file, targetColumn || null);
      setResult(response.data);
    } catch (err) {
      console.error(err);
      setResult({ error: "Backend not responding or retrain failed." });
    } finally {
      setLoading(false);
    }
  };

  // Safe renderer for metric values to prevent React crashes on objects (like CV scores)
  const renderMetricValue = (val) => {
    if (val === null || val === undefined) return "N/A";
    if (typeof val === "number") return val.toFixed(4);
    if (typeof val === "object") {
        if (val.cv_mean !== undefined) return `${val.cv_mean.toFixed(4)} (±${val.cv_std.toFixed(4)})`;
        return JSON.stringify(val);
    }
    return String(val);
  };

  return (
    <div style={{ maxWidth: "1200px", margin: "0 auto" }}>
      <motion.div initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} style={{ marginBottom: "30px" }}>
          <h2 style={{ fontSize: "36px", margin: 0, color: "#f8fafc", fontWeight: 800, letterSpacing: "-1px" }}>Model Calibration</h2>
          <p style={{ color: "#94a3b8", margin: "8px 0 0", fontSize: "15px" }}>Upload a new dataset to safely recalibrate the XGBoost system.</p>
      </motion.div>

      <motion.div variants={{ visible: { transition: { staggerChildren: 0.1 } } }} initial="hidden" animate="visible">
          
          <Card title="Upload Training Dataset" highlight>
            <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
              
              <button 
                onClick={() => document.getElementById("retrainFile").click()}
                style={{
                    padding: "16px", background: "rgba(15, 23, 42, 0.4)", color: "#f8fafc", 
                    border: "2px dashed rgba(255,255,255,0.2)", borderRadius: "12px", 
                    fontSize: "15px", fontWeight: 600, cursor: "pointer",
                    display: "flex", alignItems: "center", justifyContent: "center", gap: "10px",
                    transition: "all 0.2s"
                }}
                onMouseOver={(e) => e.currentTarget.style.borderColor = "#3b82f6"}
                onMouseOut={(e) => e.currentTarget.style.borderColor = "rgba(255,255,255,0.2)"}
              >
                  <CloudUploadIcon sx={{ color: "#93c5fd" }} /> 
                  {file ? file.name : "Select CSV File"}
              </button>
              <input id="retrainFile" type="file" accept=".csv" hidden onChange={(e) => handleFileSelect(e.target.files[0])} />

              {columns.length > 0 && (
                <div>
                  <label style={{ fontSize: "13px", fontWeight: 600, color: "#94a3b8", display: "block", marginBottom: "6px" }}>Target Column</label>
                  <select
                    value={targetColumn}
                    onChange={(e) => setTargetColumn(e.target.value)}
                    style={{ 
                      padding: "12px", borderRadius: "10px", border: "1px solid rgba(255,255,255,0.1)", 
                      background: "rgba(15, 23, 42, 0.8)", color: "#f8fafc", width: "100%", fontSize: "14px", outline: "none" 
                    }}
                  >
                    {columns.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
              )}

              <motion.button
                whileHover={!loading && file ? { scale: 1.03 } : {}}
                whileTap={!loading && file ? { scale: 0.97 } : {}}
                disabled={!file || loading}
                onClick={handleRetrain}
                style={{
                  padding: "14px", borderRadius: "10px", border: "none",
                  background: (!file || loading) ? "rgba(255,255,255,0.1)" : "linear-gradient(135deg, #3b82f6 0%, #2563eb 100%)",
                  color: (!file || loading) ? "#64748b" : "white", fontSize: "15px", fontWeight: 700,
                  cursor: (!file || loading) ? "not-allowed" : "pointer",
                  marginTop: "8px", boxShadow: (!file || loading) ? "none" : "0 10px 20px rgba(37,99,235,0.3)"
                }}
              >
                {loading ? "⚙️ Calibrating Model..." : "Retrain XGBoost Matrix"}
              </motion.button>
            </div>
          </Card>

          {/* Results Block */}
          <AnimatePresence>
            {result && (
              <motion.div key="result-card" initial={{ opacity: 0, scale: 0.95, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95 }}>
                <Card title="Calibration Report">
                  {result.error ? (
                    <div style={{ background: "rgba(239, 68, 68, 0.1)", color: "#fca5a5", padding: "16px", borderRadius: "12px", border: "1px solid rgba(239, 68, 68, 0.3)", fontWeight: 500 }}>
                      ❌ {result.error}
                    </div>
                  ) : (
                    <>
                      <div style={{ color: "#4ade80", fontWeight: 700, fontSize: "16px", marginBottom: "16px", display: "flex", alignItems: "center", gap: "8px" }}>
                        ✅ {result.status}
                      </div>

                      <div style={{ display: "flex", gap: "12px", flexWrap: "wrap", marginBottom: "20px" }}>
                        {result.model_type && (
                          <div style={{ background: "rgba(59, 130, 246, 0.1)", padding: "12px", borderRadius: "12px", textAlign: "center", border: "1px solid rgba(59, 130, 246, 0.2)" }}>
                            <div style={{ fontSize: "11px", color: "#93c5fd", textTransform: "uppercase", fontWeight: 700 }}>Model Type</div>
                            <div style={{ fontWeight: 800, color: "#eff6ff", marginTop: "4px" }}>{result.model_type}</div>
                          </div>
                        )}
                        {result.model_version && (
                          <div style={{ background: "rgba(59, 130, 246, 0.1)", padding: "12px", borderRadius: "12px", textAlign: "center", border: "1px solid rgba(59, 130, 246, 0.2)" }}>
                            <div style={{ fontSize: "11px", color: "#93c5fd", textTransform: "uppercase", fontWeight: 700 }}>Version</div>
                            <div style={{ fontWeight: 800, color: "#eff6ff", marginTop: "4px" }}>v{result.model_version}</div>
                          </div>
                        )}
                        {result.task_type && (
                          <div style={{ background: "rgba(59, 130, 246, 0.1)", padding: "12px", borderRadius: "12px", textAlign: "center", border: "1px solid rgba(59, 130, 246, 0.2)" }}>
                            <div style={{ fontSize: "11px", color: "#93c5fd", textTransform: "uppercase", fontWeight: 700 }}>Task</div>
                            <div style={{ fontWeight: 800, color: "#eff6ff", marginTop: "4px" }}>{result.task_type}</div>
                          </div>
                        )}
                      </div>

                      {result.model_performance && (
                        <div>
                          <h4 style={{ margin: "0 0 12px", color: "#94a3b8" }}>Performance Metrics</h4>
                          <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
                            {Object.entries(result.model_performance).map(([key, val]) => (
                              <div key={key} style={{ background: "rgba(255,255,255,0.05)", padding: "10px 16px", borderRadius: "10px", border: "1px solid rgba(255,255,255,0.1)", minWidth: "90px" }}>
                                <div style={{ fontSize: "12px", color: "#94a3b8" }}>{key}</div>
                                <div style={{ fontSize: "15px", fontWeight: 800, color: "#f8fafc", marginTop: "2px" }}>
                                  {renderMetricValue(val)}
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </>
                  )}
                </Card>
              </motion.div>
            )}
          </AnimatePresence>

      </motion.div>
    </div>
  );
}