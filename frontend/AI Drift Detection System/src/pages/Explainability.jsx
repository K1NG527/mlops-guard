// ============================================================
// Explainability.jsx — Dark Mode 3D UI & Error Handling
// ============================================================

import React, { useState } from "react";
import Papa from "papaparse";
import { explainModel } from "../services/api";
import { motion, AnimatePresence } from "framer-motion";
import CloudUploadIcon from '@mui/icons-material/CloudUpload';

import { 
  Box,
  Typography
} from "@mui/material";

import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, Cell,
} from "recharts";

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
      maxWidth: "1100px"
    }}
  >
    <h3 style={{ margin: "0 0 16px", fontSize: "18px", color: highlight ? "#93c5fd" : "#f8fafc" }}>{title}</h3>
    {children}
  </motion.div>
);

export default function Explainability() {
  const [file, setFile] = useState(null);
  const [columns, setColumns] = useState([]);
  const [targetColumn, setTargetColumn] = useState("");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [importance, setImportance] = useState(null);
  const [sampleExplanations, setSampleExplanations] = useState([]);
  const [taskType, setTaskType] = useState("");

  const handleFileUpload = (uploadedFile) => {
    setFile(uploadedFile);
    setError("");
    setImportance(null);
    setSampleExplanations([]);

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

  const handleExplain = async () => {
    if (!file || !targetColumn) {
      setError("Please upload a dataset and select a target column.");
      return;
    }

    try {
      setLoading(true);
      setError("");

      const res = await explainModel(file, targetColumn);

      if (res.data.error) {
        setError(res.data.error);
        return;
      }

      setImportance(res.data.feature_importance || {});
      setSampleExplanations(res.data.sample_explanations || []);
      setTaskType(res.data.task_type || "");
    } catch (err) {
      console.error(err);
      setError("Backend not responding or /explain failed.");
    } finally {
      setLoading(false);
    }
  };

  const chartData = importance
    ? Object.entries(importance)
        .map(([feature, value]) => ({ feature, importance: parseFloat(value.toFixed(6)) }))
        .sort((a, b) => b.importance - a.importance)
        .slice(0, 20)
    : [];

  const COLORS = [
    "#93c5fd", "#60a5fa", "#3b82f6", "#2563eb", "#1d4ed8",
    "#1e40af", "#1e3a8a", "#0f172a", "#38bdf8", "#0284c7"
  ];

  return (
    <div style={{ maxWidth: "1200px", margin: "0 auto" }}>
      <motion.div initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} style={{ marginBottom: "30px" }}>
          <h2 style={{ fontSize: "36px", margin: 0, color: "#f8fafc", fontWeight: 800, letterSpacing: "-1px" }}>Model Transparency</h2>
          <p style={{ color: "#94a3b8", margin: "8px 0 0", fontSize: "15px" }}>Deconstruct black-box predictions using SHAP (SHapley Additive exPlanations).</p>
      </motion.div>

      <motion.div variants={{ visible: { transition: { staggerChildren: 0.1 } } }} initial="hidden" animate="visible">
          
          <Card title="Upload Dataset to Explain" highlight>
            <div style={{ display: "flex", gap: "12px", flexWrap: "wrap", alignItems: "center" }}>
              <button
                style={{
                  padding: "12px 20px", background: "rgba(15, 23, 42, 0.4)", color: "#f8fafc",
                  border: "2px dashed rgba(255,255,255,0.2)", borderRadius: "12px", fontSize: "14px", fontWeight: 600, cursor: "pointer",
                  display: "flex", alignItems: "center", gap: "8px", transition: "all 0.2s"
                }}
                onClick={() => document.getElementById("explainFile").click()}
                onMouseOver={(e) => e.currentTarget.style.borderColor = "#3b82f6"}
                onMouseOut={(e) => e.currentTarget.style.borderColor = "rgba(255,255,255,0.2)"}
              >
                <CloudUploadIcon fontSize="small" sx={{ color: "#93c5fd" }} /> {file ? file.name : "Select CSV"}
              </button>
              <input id="explainFile" type="file" accept=".csv" hidden
                onChange={(e) => handleFileUpload(e.target.files[0])}
              />

              {columns.length > 0 && (
                <select
                  value={targetColumn}
                  onChange={(e) => setTargetColumn(e.target.value)}
                  style={{ 
                    padding: "12px", borderRadius: "10px", border: "1px solid rgba(255,255,255,0.1)", 
                    background: "rgba(15, 23, 42, 0.8)", color: "#f8fafc", width: "280px", outline: "none" 
                  }}
                >
                  <option value="">(Optional) Target Column</option>
                  {columns.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              )}

              <motion.button
                whileHover={!loading && file ? { scale: 1.05 } : {}}
                whileTap={!loading && file ? { scale: 0.95 } : {}}
                onClick={handleExplain}
                disabled={loading || !file}
                style={{
                  padding: "12px 24px", borderRadius: "12px",
                  border: "none", background: loading || !file ? "rgba(255,255,255,0.1)" : "linear-gradient(135deg, #3b82f6 0%, #2563eb 100%)",
                  color: loading || !file ? "#64748b" : "white", cursor: loading || !file ? "not-allowed" : "pointer",
                  fontSize: "14px", fontWeight: 700, boxShadow: loading || !file ? "none" : "0 10px 20px rgba(37,99,235,0.3)"
                }}
              >
                {loading ? "⚙️ Computing SHAP..." : "Generate Explanations"}
              </motion.button>
            </div>

            <AnimatePresence>
                {error && (
                <motion.div key="error-box" initial={{ opacity: 0, y: -10, height: 0 }} animate={{ opacity: 1, y: 0, height: "auto" }} exit={{ opacity: 0, y: -10, height: 0 }}
                    style={{ marginTop: "16px", background: "rgba(239, 68, 68, 0.1)", color: "#fca5a5", padding: "16px", borderRadius: "12px", border: "1px solid rgba(239, 68, 68, 0.3)", fontWeight: 500, lineHeight: 1.5 }}
                >
                    ❌ {error}
                </motion.div>
                )}
            </AnimatePresence>
          </Card>
          
          {/* Skeletons while loading */}
          {loading && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
               <Box sx={{ height: 400, borderRadius: "20px", background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.05)", position: "relative", overflow: "hidden" }}>
                  <Box className="shimmer" sx={{ position: "absolute", inset: 0, background: "linear-gradient(90deg, transparent, rgba(255,255,255,0.05), transparent)", animation: "shimmer 2s infinite" }} />
                  <Box sx={{ p: 3 }}><Box sx={{ width: "200px", height: "20px", background: "rgba(255,255,255,0.1)", borderRadius: 1 }} /></Box>
               </Box>
               <Box sx={{ height: 300, borderRadius: "20px", background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.05)" }} />
            </motion.div>
          )}

          {/* Feature Importance Chart */}
          {chartData.length > 0 && (
            <>
            <Card title="Global Feature Importance (Mean |SHAP|)">
              <div style={{ display: "flex", gap: "10px", marginBottom: "16px" }}>
                  <div style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)", padding: "8px 14px", borderRadius: "8px", fontSize: "12px", color: "#94a3b8", fontWeight: 600 }}>
                      TASK TYPE: <span style={{ color: "#f8fafc" }}>{taskType}</span>
                  </div>
              </div>
              <div style={{ width: "100%", minHeight: "350px", height: Math.max(350, chartData.length * 36) }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData} layout="vertical" margin={{ left: 120 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.1)" />
                    <XAxis type="number" tick={{fill: "#94a3b8"}} stroke="rgba(255,255,255,0.2)" />
                    <YAxis type="category" dataKey="feature" width={110} tick={{ fontSize: 12, fill: "#e2e8f0" }} stroke="rgba(255,255,255,0.2)" />
                    <Tooltip cursor={{fill: "rgba(255,255,255,0.05)"}} contentStyle={{ background: "rgba(15,23,42,0.9)", border: "1px solid rgba(255,255,255,0.1)", color: "#f8fafc", borderRadius: "8px" }} />
                    <Bar dataKey="importance" radius={[0, 6, 6, 0]}>
                      {chartData.map((_, idx) => <Cell key={idx} fill={COLORS[idx % COLORS.length]} />)}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <Card title="🤖 Human-Friendly Interpretation" highlight>
               <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                  <div>
                     <Typography sx={{ color: "#93c5fd", fontWeight: 700, fontSize: "14px", mb: 1 }}>🌟 What is SHAP Seeing?</Typography>
                     <Typography sx={{ color: "#cbd5e1", fontSize: "14px", lineHeight: 1.6 }}>
                        The chart above shows which pieces of information had the most influence on the AI's decisions. 
                        The top feature, <b>{chartData[0]?.feature}</b>, is the most important "lever" the model uses to make its predictions.
                     </Typography>
                  </div>
                  <div>
                     <Typography sx={{ color: "#93c5fd", fontWeight: 700, fontSize: "14px", mb: 1 }}>⚖️ Why was there Drift?</Typography>
                     <Typography sx={{ color: "#cbd5e1", fontSize: "14px", lineHeight: 1.6 }}>
                        Drift happens when the real world changes. For example, if user behavior shifts or market trends fluctuate, the AI's old training data becomes "stale." 
                        By analyzing these explanations, you can see if the AI is still focusing on the <i>right</i> things or if it's getting confused by new patterns.
                     </Typography>
                  </div>
                  <div>
                     <Typography sx={{ color: "#93c5fd", fontWeight: 700, fontSize: "14px", mb: 1 }}>🛡️ What was done?</Typography>
                     <Typography sx={{ color: "#cbd5e1", fontSize: "14px", lineHeight: 1.6 }}>
                        The system is designed to detect these shifts automatically. When drift is high, the <b>Retraining Matrix</b> kicks in to 
                        teach the AI these new patterns, ensuring it stays accurate and reliable over time.
                     </Typography>
                  </div>
               </div>
            </Card>
            </>
          )}

          {/* Per-Prediction SHAP Values */}
          {sampleExplanations.length > 0 && (
            <Card title="Raw SHAP Matrices (First 5 Predictions)">
              <div style={{ overflowX: "auto", borderRadius: "12px", border: "1px solid rgba(255,255,255,0.1)" }}>
                <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "13px", background: "rgba(15, 23, 42, 0.4)" }}>
                  <thead>
                    <tr style={{ background: "rgba(255,255,255,0.05)", borderBottom: "1px solid rgba(255,255,255,0.1)" }}>
                      <th style={{ padding: "14px", textAlign: "left", color: "#f8fafc" }}>Sample ID</th>
                      {Object.keys(sampleExplanations[0]).map((f) => (
                        <th key={f} style={{ padding: "14px", textAlign: "right", color: "#94a3b8" }}>{f}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {sampleExplanations.map((sample, idx) => (
                      <tr key={idx} style={{ borderBottom: "1px solid rgba(255,255,255,0.05)", transition: "background 0.2s" }} onMouseOver={e => e.currentTarget.style.background="rgba(255,255,255,0.05)"} onMouseOut={e => e.currentTarget.style.background="transparent"}>
                        <td style={{ padding: "14px", fontWeight: 700, color: "#e2e8f0" }}>#{idx + 1}</td>
                        {Object.entries(sample).map(([f, v]) => {
                          const numV = Number(v) || 0;
                          return (
                          <td key={f} style={{
                            padding: "14px", textAlign: "right",
                            color: numV > 0 ? "#4ade80" : numV < 0 ? "#f87171" : "#94a3b8",
                            fontWeight: Math.abs(numV) > 0.1 ? 700 : 500,
                          }}>
                            {numV > 0 ? "+" : ""}{numV.toFixed(4)}
                          </td>
                        )})}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          )}
      </motion.div>
    </div>
  );
}
