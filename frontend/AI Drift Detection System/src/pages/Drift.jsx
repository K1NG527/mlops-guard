// ============================================================
// Drift.jsx — Dark Mode 3D Interactive UI & AI Explanations
// ============================================================

import React, { useMemo, useState } from "react";
import Papa from "papaparse";
import { detectDriftSingle, explainDriftAi } from "../services/api";
import { motion, AnimatePresence } from "framer-motion";
import AutoAwesomeIcon from '@mui/icons-material/AutoAwesome';
import CloudUploadIcon from '@mui/icons-material/CloudUpload';

import {
  ResponsiveContainer, ScatterChart, Scatter, XAxis, YAxis, Tooltip, CartesianGrid,
  BarChart, Bar, Legend, LineChart, Line, ReferenceLine, Brush, Cell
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

const TypewriterText = ({ text }) => {
  const [displayed, setDisplayed] = useState("");
  
  React.useEffect(() => {
    let i = 0;
    setDisplayed("");
    const interval = setInterval(() => {
      setDisplayed(text.slice(0, i));
      i++;
      if (i > text.length) clearInterval(interval);
    }, 15);
    return () => clearInterval(interval);
  }, [text]);

  return <div style={{ whiteSpace: "pre-wrap", lineHeight: 1.6 }}>{displayed}</div>;
};

export default function Drift() {
  const [singleFile, setSingleFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [datasetDriftReport, setDatasetDriftReport] = useState(null);
  const [datasetDriftDetected, setDatasetDriftDetected] = useState(null);
  const [decision, setDecision] = useState(null);
  
  const [refData, setRefData] = useState([]);
  const [currData, setCurrData] = useState([]);
  const [selectedFeature, setSelectedFeature] = useState("");

  const [psiReport, setPsiReport] = useState(null);
  const [psiDriftDetected, setPsiDriftDetected] = useState(null);
  const [aiDriftResult, setAiDriftResult] = useState(null);

  const [columns, setColumns] = useState([]);
  const [targetColumn, setTargetColumn] = useState("");

  // AI Explanation State
  const [aiExplanation, setAiExplanation] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [showAiDrawer, setShowAiDrawer] = useState(false);

  const extractColumns = (file) => {
    Papa.parse(file, {
      header: true, preview: 1,
      complete: (results) => {
        const cols = results.meta.fields || [];
        setColumns(cols);
      },
    });
  };

  const handleSingleUpload = (file) => {
    setSingleFile(file);
    extractColumns(file);
    Papa.parse(file, {
      header: true, skipEmptyLines: true, dynamicTyping: true,
      complete: (results) => {
        const data = results.data || [];
        const splitIdx = Math.floor(data.length * 0.7);
        setRefData(data.slice(0, splitIdx));
        setCurrData(data.slice(splitIdx));
      },
    });
  };

  const processResult = (data) => {
    if (data.error) {
      setError(data.error);
      return;
    }
    setDatasetDriftReport(data.dataset_drift_report || {});
    setDatasetDriftDetected(data.dataset_drift_detected);
    setDecision(data.decision || {});
    setPsiReport(data.psi_report || {});
    setPsiDriftDetected(data.psi_drift_detected);
    setAiDriftResult(data.ai_drift_result || {});

    const driftCols = Object.keys(data.dataset_drift_report || {});
    if (driftCols.length > 0) setSelectedFeature(driftCols[0]);
    setShowAiDrawer(false);
    setAiExplanation("");
  };

  const handleRunSingle = async () => {
    if (!singleFile) {
        setError("Upload a CSV file first."); return;
    }
    try {
      setLoading(true); setError("");
      const res = await detectDriftSingle(singleFile, targetColumn);
      processResult(res.data);
    } catch (err) {
      setError("Backend failed.");
    } finally {
      setLoading(false);
    }
  };

  const handleAskAi = async () => {
      setShowAiDrawer(true);
      setAiLoading(true);
      try {
          const payload = {
              dataset_drift_report: datasetDriftReport,
              psi_report: psiReport,
              ai_drift_result: aiDriftResult
          };
          const res = await explainDriftAi(payload);
          if (res.data.error) setAiExplanation(res.data.error);
          else setAiExplanation(res.data.explanation);
      } catch (err) {
          setAiExplanation("Failed to connect to AI engine.");
      } finally {
          setAiLoading(false);
      }
  };

  // ---------------------------------
  // CHARTS DATA PREP
  // ---------------------------------
  const scatterData = useMemo(() => {
    if (!datasetDriftReport) return [];
    return Object.entries(datasetDriftReport)
      .map(([feature, info]) => {
        const pVal = info.p_value;
        if (typeof pVal !== "number" || isNaN(pVal) || pVal === null) return null;
        return {
          feature,
          p_value: parseFloat(pVal.toFixed(6)),
          drifted: info.dataset_drift_detected,
        };
      })
      .filter(Boolean);
  }, [datasetDriftReport]);

  const topDriftedFeatures = useMemo(() => {
    if (!datasetDriftReport) return [];
    return Object.entries(datasetDriftReport)
      .filter(([_, info]) => typeof info.p_value === "number" && !isNaN(info.p_value))
      .sort((a, b) => a[1].p_value - b[1].p_value)
      .slice(0, 10)
      .map(([feature, info]) => ({ feature, p_value: info.p_value }));
  }, [datasetDriftReport]);

  const distData = useMemo(() => {
    if (!selectedFeature || !refData.length || !currData.length) return [];
    const featureData = [];
    const maxLen = Math.max(refData.length, currData.length);
    for (let i = 0; i < maxLen; i++) {
      const refVal = refData[i]?.[selectedFeature];
      const curVal = currData[i]?.[selectedFeature];
      if (typeof refVal === "number" || typeof curVal === "number") {
        featureData.push({
          index: i,
          Reference: typeof refVal === "number" ? refVal : null,
          Current: typeof curVal === "number" ? curVal : null,
        });
      }
    }
    return featureData.sort((a, b) => (a.Reference || 0) - (b.Reference || 0));
  }, [selectedFeature, refData, currData]);

  // Premium UI Components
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
        marginBottom: "24px", perspective: "1000px"
      }}
    >
      <h3 style={{ margin: "0 0 16px", fontSize: "18px", color: highlight ? "#93c5fd" : "#f8fafc" }}>{title}</h3>
      {children}
    </motion.div>
  );

  return (
    <div style={{ maxWidth: "1200px", margin: "0 auto" }}>
      <motion.div initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "30px", maxWidth: "1200px" }}>
          <div>
              <h2 style={{ fontSize: "36px", margin: 0, color: "#f8fafc", fontWeight: 800, letterSpacing: "-1px" }}>Drift Intelligence</h2>
              <p style={{ color: "#94a3b8", margin: "8px 0 0", fontSize: "15px" }}>Detect structural shifts in your data streams using KS-Tests, PSI, and Isolation Forests.</p>
          </div>
          
          {(datasetDriftDetected || psiDriftDetected) && (
              <motion.button
                  whileHover={{ scale: 1.05, boxShadow: "0 0 20px rgba(59, 130, 246, 0.6)" }}
                  whileTap={{ scale: 0.95 }}
                  onClick={handleAskAi}
                  style={{
                      background: "linear-gradient(135deg, #3b82f6 0%, #2563eb 100%)", color: "white",
                      border: "none", borderRadius: "12px", padding: "12px 24px",
                      fontSize: "15px", fontWeight: 700, cursor: "pointer",
                      display: "flex", alignItems: "center", gap: "8px",
                      boxShadow: "0 10px 20px rgba(37,99,235,0.3)"
                  }}
              >
                  <AutoAwesomeIcon /> Ask AI Why
              </motion.button>
          )}
      </motion.div>

      {/* AI Drawer */}
      <AnimatePresence>
          {showAiDrawer && (
              <motion.div
                  initial={{ opacity: 0, height: 0, marginBottom: 0 }}
                  animate={{ opacity: 1, height: "auto", marginBottom: 24 }}
                  exit={{ opacity: 0, height: 0, marginBottom: 0 }}
                  style={{ maxWidth: "1200px", overflow: "hidden" }}
              >
                  <div style={{
                      background: "rgba(15, 23, 42, 0.8)", color: "#f8fafc", padding: "24px",
                      borderRadius: "20px", boxShadow: "0 20px 40px rgba(0,0,0,0.4)", backdropFilter: "blur(12px)",
                      border: "1px solid rgba(59, 130, 246, 0.4)", position: "relative"
                  }}>
                      <button onClick={() => setShowAiDrawer(false)} style={{ position: "absolute", top: "16px", right: "16px", background: "transparent", border: "none", color: "#94a3b8", cursor: "pointer", fontSize: "20px" }}>✕</button>
                      <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "16px" }}>
                          <AutoAwesomeIcon style={{ color: "#93c5fd" }} />
                          <h3 style={{ margin: 0, color: "#93c5fd" }}>AI Insights</h3>
                      </div>
                      
                      {aiLoading ? (
                          <div style={{ display: "flex", gap: "8px", alignItems: "center", color: "#94a3b8" }}>
                              <motion.div animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 1, ease: "linear" }}>⚙️</motion.div>
                              Analyzing statistical distributions...
                          </div>
                      ) : (
                          <TypewriterText text={aiExplanation} />
                      )}
                  </div>
              </motion.div>
          )}
      </AnimatePresence>

      <motion.div variants={{ visible: { transition: { staggerChildren: 0.1 } } }} initial="hidden" animate="visible" style={{ maxWidth: "1200px" }}>
          
          <Card title="📤 Upload Data Stream" highlight>
            <div style={{ display: "flex", gap: "12px", alignItems: "center", flexWrap: "wrap" }}>
              <button 
                style={{ 
                  padding: "12px 24px", background: "rgba(15, 23, 42, 0.4)", color: "#f8fafc", 
                  border: "2px dashed rgba(255,255,255,0.2)", borderRadius: "12px", 
                  fontSize: "14px", fontWeight: 600, cursor: "pointer", display: "flex", alignItems: "center", gap: "8px",
                  transition: "all 0.2s" 
                }} 
                onClick={() => document.getElementById("singleDriftFile").click()}
                onMouseOver={(e) => e.currentTarget.style.borderColor = "#3b82f6"}
                onMouseOut={(e) => e.currentTarget.style.borderColor = "rgba(255,255,255,0.2)"}
              >
                <CloudUploadIcon fontSize="small" sx={{ color: "#93c5fd" }} /> Upload Production CSV
              </button>
              <input id="singleDriftFile" type="file" accept=".csv" hidden onChange={(e) => handleSingleUpload(e.target.files[0])} />
              
              {singleFile && <span style={{ color: "#4ade80", fontWeight: 700, backgroundColor: "rgba(74, 222, 128, 0.1)", padding: "12px 16px", borderRadius: "12px", border: "1px solid rgba(74, 222, 128, 0.2)" }}>✅ {singleFile.name} attached</span>}
              
              {columns.length > 0 && (
                <select value={targetColumn} onChange={(e) => setTargetColumn(e.target.value)} style={{ padding: "12px", borderRadius: "12px", border: "1px solid rgba(255,255,255,0.1)", background: "rgba(15, 23, 42, 0.8)", color: "#f8fafc", outline: "none", fontWeight: 500 }}>
                  <option value="">(Optional) Target Column</option>
                  {columns.map(c => <option key={c} value={c}>{c}</option>)}
                </select>
              )}
              
              <motion.button 
                whileHover={!loading ? { scale: 1.05 } : {}} whileTap={!loading ? { scale: 0.95 } : {}}
                onClick={handleRunSingle} disabled={loading}
                style={{ 
                  padding: "12px 24px", background: loading ? "rgba(255,255,255,0.1)" : "linear-gradient(135deg, #3b82f6 0%, #2563eb 100%)", 
                  color: loading ? "#64748b" : "white", border: "none", borderRadius: "12px", 
                  cursor: loading?"not-allowed":"pointer", fontWeight: 700,
                  boxShadow: loading ? "none" : "0 10px 20px rgba(37,99,235,0.3)"
                }}
              >
                {loading ? "Analyzing..." : "Run Drift Analysis"}
              </motion.button>
            </div>
            {error && <p style={{ color: "#fca5a5", fontWeight: 600, marginTop: "16px", background: "rgba(239, 68, 68, 0.1)", padding: "12px", borderRadius: "8px", border: "1px solid rgba(239, 68, 68, 0.3)" }}>❌ {error}</p>}
          </Card>

          {decision && decision.retrain_reason && (
              <motion.div variants={cardVariants} style={{ background: datasetDriftDetected || psiDriftDetected ? "rgba(124, 45, 18, 0.2)" : "rgba(21, 128, 61, 0.2)", border: `1px solid ${datasetDriftDetected || psiDriftDetected ? "rgba(234, 88, 12, 0.4)" : "rgba(34, 197, 94, 0.4)"}`, padding: "20px", borderRadius: "16px", marginBottom: "24px", backdropFilter: "blur(12px)" }}>
                  <h3 style={{ margin: "0 0 8px", color: datasetDriftDetected || psiDriftDetected ? "#fdba74" : "#86efac" }}>
                      {datasetDriftDetected || psiDriftDetected ? "⚠️ System Alert: Drift Detected" : "✅ System Healthy"}
                  </h3>
                  <p style={{ margin: 0, color: "#f8fafc", fontWeight: 500 }}>{decision.retrain_reason}</p>
              </motion.div>
          )}

          {datasetDriftReport && (
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "24px" }}>
                <Card title="P-Value Distribution (KS Test)">
                    <div style={{ height: 300, width: "100%" }}>
                        <ResponsiveContainer width="100%" height="100%">
                        <ScatterChart margin={{ left: -20, right: 20 }}>
                            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.1)" />
                            <XAxis dataKey="feature" type="category" tick={{fontSize:11, fill: "#94a3b8"}} stroke="rgba(255,255,255,0.2)" />
                            <YAxis dataKey="p_value" type="number" domain={[0, 1]} tick={{fontSize:11, fill: "#94a3b8"}} stroke="rgba(255,255,255,0.2)" />
                            <Tooltip cursor={{ strokeDasharray: '3 3', stroke: "rgba(255,255,255,0.1)" }} 
                                content={({ payload }) => {
                                    if (!payload || !payload.length) return null;
                                    const data = payload[0].payload;
                                    return (
                                        <div style={{ background: "rgba(15,23,42,0.9)", padding: "12px", borderRadius: "8px", border: "1px solid rgba(255,255,255,0.1)", color: "#f8fafc" }}>
                                            <p style={{ margin: "0 0 4px", fontWeight: 700 }}>{data.feature}</p>
                                            <p style={{ margin: 0, color: data.p_value < 0.05 ? "#fca5a5" : "#6ee7b7", fontWeight: 600 }}>
                                                P-Value: {data.p_value.toFixed(4)}
                                            </p>
                                        </div>
                                    );
                                }}
                            />
                            <ReferenceLine y={0.05} stroke="#f87171" strokeDasharray="3 3" label={{ position: 'top', value: 'Threshold (0.05)', fill: '#fca5a5', fontSize: 12 }} />
                            <Scatter data={scatterData}>
                                {scatterData.map((entry, index) => (
                                    <Cell key={`cell-${index}`} fill={entry.p_value < 0.05 ? "#ef4444" : "#10b981"} />
                                ))}
                            </Scatter>
                        </ScatterChart>
                        </ResponsiveContainer>
                    </div>
                </Card>

                <Card title="Top 10 Drifted Features">
                    <div style={{ height: 300, width: "100%" }}>
                        <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={topDriftedFeatures} layout="vertical" margin={{ left: 80 }}>
                            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.1)" />
                            <XAxis type="number" domain={[0, 1]} tick={{fill: "#94a3b8"}} stroke="rgba(255,255,255,0.2)" />
                            <YAxis type="category" dataKey="feature" tick={{fontSize: 11, fill: "#e2e8f0"}} width={75} stroke="rgba(255,255,255,0.2)" />
                            <Tooltip cursor={{fill: "rgba(255,255,255,0.05)"}} contentStyle={{ background: "rgba(15,23,42,0.9)", border: "1px solid rgba(255,255,255,0.1)", color: "#f8fafc", borderRadius: "8px" }} />
                            <ReferenceLine x={0.05} stroke="#f87171" strokeDasharray="3 3" />
                            <Bar dataKey="p_value" radius={[0, 4, 4, 0]}>
                                {topDriftedFeatures.map((entry, index) => (
                                    <Cell key={`cell-${index}`} fill={entry.p_value < 0.05 ? "#ef4444" : "#475569"} />
                                ))}
                            </Bar>
                            </BarChart>
                        </ResponsiveContainer>
                    </div>
                </Card>
            </div>
          )}

          {distData.length > 0 && selectedFeature && (
              <Card title={`Feature Distribution Shift: ${selectedFeature}`}>
                  <div style={{ marginBottom: "16px" }}>
                      <select value={selectedFeature} onChange={(e) => setSelectedFeature(e.target.value)} style={{ padding: "8px 12px", borderRadius: "8px", border: "1px solid rgba(255,255,255,0.1)", background: "rgba(15, 23, 42, 0.8)", color: "#f8fafc", outline: "none", width: "250px" }}>
                          {Object.keys(datasetDriftReport || {}).map(f => <option key={f} value={f}>{f}</option>)}
                      </select>
                  </div>
                  <div style={{ height: 350, width: "100%" }}>
                      <ResponsiveContainer width="100%" height="100%">
                          <LineChart data={distData}>
                              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.1)" />
                              <XAxis dataKey="index" tick={false} stroke="rgba(255,255,255,0.2)" />
                              <YAxis tick={{fill: "#94a3b8"}} stroke="rgba(255,255,255,0.2)" />
                              <Tooltip contentStyle={{ background: "rgba(15,23,42,0.9)", border: "1px solid rgba(255,255,255,0.1)", color: "#f8fafc", borderRadius: "8px" }} />
                              <Legend verticalAlign="top" height={36} wrapperStyle={{ color: "#e2e8f0" }} />
                              <Line type="monotone" dataKey="Reference" stroke="#94a3b8" strokeWidth={2} dot={false} fillOpacity={0.1} />
                              <Line type="monotone" dataKey="Current" stroke="#3b82f6" strokeWidth={2} dot={false} fillOpacity={0.1} activeDot={{ r: 6 }} />
                              <Brush dataKey="index" height={30} stroke="#3b82f6" fill="rgba(15, 23, 42, 0.8)" />
                          </LineChart>
                      </ResponsiveContainer>
                  </div>
              </Card>
          )}
      </motion.div>
    </div>
  );
}
