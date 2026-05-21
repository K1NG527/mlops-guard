// ============================================================
// History.jsx — Dark Mode Glassmorphic Model Audit Log
// ============================================================

import React, { useEffect, useState } from "react";
import { Box, Typography, Button, Stack, Chip, Card, CardContent } from "@mui/material";
import { getModelHistory } from "../services/api";
import { motion, AnimatePresence } from "framer-motion";
import HistoryIcon from '@mui/icons-material/History';
import RefreshIcon from '@mui/icons-material/Refresh';

const cardVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.4 } },
};

const renderMetricValue = (val) => {
  if (val === null || val === undefined) return "N/A";
  if (typeof val === "number") return val.toFixed(4);
  if (typeof val === "object") {
    // Specific handler for cross-validation dictionaries
    if (val.cv_mean !== undefined) {
      return `${val.cv_mean.toFixed(4)} (±${val.cv_std?.toFixed(4) || "0"})`;
    }
    return JSON.stringify(val);
  }
  return String(val);
};

const MetricBox = ({ title, value }) => (
  <Box
    sx={{
      p: 1.5,
      borderRadius: 3,
      background: "rgba(255, 255, 255, 0.05)",
      border: "1px solid rgba(255, 255, 255, 0.1)",
      textAlign: "center",
      minWidth: 100,
      flex: 1
    }}
  >
    <Typography sx={{ fontSize: 11, color: "#94a3b8", textTransform: "uppercase", fontWeight: 700, mb: 0.5 }}>{title}</Typography>
    <Typography sx={{ fontWeight: 800, fontSize: 16, color: "#f8fafc" }}>
      {renderMetricValue(value)}
    </Typography>
  </Box>
);

export default function History() {
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const fetchHistory = async () => {
    try {
      setLoading(true);
      setError("");
      const res = await getModelHistory();
      setHistory(res.data.history || []);
    } catch (err) {
      console.error(err);
      setError("Backend not responding or /model-history not working.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchHistory();
  }, []);

  const formatDate = (isoString) => {
    try {
      return new Date(isoString).toLocaleString(undefined, {
        dateStyle: 'medium',
        timeStyle: 'short'
      });
    } catch {
      return isoString;
    }
  };

  return (
    <Box sx={{ maxWidth: 1200, margin: "0 auto" }}>
      <motion.div initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }}>
        <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", mb: 4 }}>
          <Box>
            <Typography variant="h4" sx={{ mb: 1, fontWeight: 800, color: "#f8fafc", display: "flex", alignItems: "center", gap: 1.5 }}>
              <HistoryIcon sx={{ fontSize: 36, color: "#3b82f6" }} /> Audit Log
            </Typography>
            <Typography sx={{ color: "#94a3b8" }}>
              Explore the lifecycle of your models, including drift detections and autonomous retraining events.
            </Typography>
          </Box>
          <Button
            variant="contained"
            onClick={fetchHistory}
            disabled={loading}
            startIcon={<RefreshIcon />}
            sx={{ 
                background: "rgba(59, 130, 246, 0.1)", 
                color: "#93c5fd", 
                border: "1px solid rgba(59, 130, 246, 0.3)",
                backdropFilter: "blur(4px)",
                "&:hover": { background: "rgba(59, 130, 246, 0.2)" }
            }}
          >
            Refresh
          </Button>
        </Box>
      </motion.div>

      {error && (
        <Box sx={{ p: 2, mb: 3, background: "rgba(239, 68, 68, 0.1)", border: "1px solid rgba(239, 68, 68, 0.3)", borderRadius: 3 }}>
          <Typography color="#fca5a5" fontWeight={600}>❌ {error}</Typography>
        </Box>
      )}

      {loading && history.length === 0 && (
        <Stack spacing={2}>
           {[1, 2, 3].map(i => (
             <Box key={i} sx={{ height: 200, borderRadius: 5, background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.05)" }} />
           ))}
        </Stack>
      )}

      {!loading && history.length === 0 && (
        <Box sx={{ textAlign: "center", py: 10, background: "rgba(255,255,255,0.02)", borderRadius: 5, border: "2px dashed rgba(255,255,255,0.05)" }}>
          <Typography sx={{ color: "#64748b", fontSize: 18, fontWeight: 600 }}>
            No mission history recorded yet.
          </Typography>
        </Box>
      )}

      <Stack spacing={3}>
        <AnimatePresence>
          {history
            .slice()
            .reverse()
            .map((item, index) => (
              <motion.div
                key={index}
                variants={cardVariants}
                initial="hidden"
                animate="visible"
                layout
              >
                <Card sx={{ 
                    borderLeft: item.dataset_drift_detected || item.ai_drift_detected || item.psi_drift_detected
                      ? "6px solid #f87171" 
                      : "6px solid #4ade80",
                    position: "relative",
                    overflow: "visible"
                }}>
                  <CardContent sx={{ p: 3 }}>
                    {/* HEADER */}
                    <Box sx={{ display: "flex", justifyContent: "space-between", mb: 2, flexWrap: "wrap", gap: 1 }}>
                      <Box>
                        <Typography variant="h6" sx={{ fontWeight: 800, color: "#f8fafc" }}>
                          {item.retrain_reason || "Retrain Event"}
                        </Typography>
                        <Typography sx={{ fontSize: 13, color: "#64748b", fontWeight: 600 }}>
                          {formatDate(item.timestamp)}
                        </Typography>
                      </Box>
                      <Stack direction="row" spacing={1}>
                        {item.model_version && <Chip label={`v${item.model_version}`} size="small" sx={{ background: "rgba(59, 130, 246, 0.2)", color: "#93c5fd", border: "1px solid rgba(59, 130, 246, 0.3)", fontWeight: 700 }} />}
                        {item.model_type && <Chip label={item.model_type} size="small" variant="outlined" sx={{ borderColor: "rgba(255,255,255,0.2)", color: "#cbd5e1" }} />}
                      </Stack>
                    </Box>

                    {/* DRIFT FLAGS */}
                    <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap", mb: 3 }}>
                      {[
                        { label: "KS Drift", val: item.dataset_drift_detected },
                        { label: "PSI Drift", val: item.psi_drift_detected },
                        { label: "AI Drift", val: item.ai_drift_detected },
                        { label: "Model Drift", val: item.model_drift_detected }
                      ].map(d => d.val !== null && d.val !== undefined && (
                        <Chip 
                          key={d.label}
                          label={`${d.label}: ${d.val ? 'YES' : 'NO'}`} 
                          size="small" 
                          sx={{ 
                            background: d.val ? "rgba(239, 68, 68, 0.15)" : "rgba(34, 197, 94, 0.15)",
                            color: d.val ? "#fca5a5" : "#86efac",
                            border: `1px solid ${d.val ? 'rgba(239, 68, 68, 0.3)' : 'rgba(34, 197, 94, 0.3)'}`,
                            fontWeight: 700,
                            fontSize: 10
                          }} 
                        />
                      ))}
                    </Box>

                    {/* DECISION REASONING */}
                    {item.decision_reasoning && (
                      <Box sx={{ mb: 3, p: 2, borderRadius: 3, background: "rgba(15, 23, 42, 0.4)", border: "1px solid rgba(255,255,255,0.05)" }}>
                        <Typography sx={{ fontSize: 12, fontWeight: 800, color: "#93c5fd", textTransform: "uppercase", mb: 0.5, display: "flex", alignItems: "center", gap: 1 }}>
                          🧠 AI Reasoning {item.decision_reasoning.confidence && <span>• {item.decision_reasoning.confidence} Confidence</span>}
                        </Typography>
                        <Typography sx={{ fontSize: 14, color: "#cbd5e1", lineHeight: 1.6 }}>
                          {item.decision_reasoning.reason}
                        </Typography>
                      </Box>
                    )}

                    {/* PERFORMANCE BLOCKS */}
                    <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "1fr 1fr" }, gap: 3 }}>
                      <Box>
                        <Typography variant="subtitle2" sx={{ mb: 1.5, color: "#94a3b8", fontWeight: 700, fontSize: 11, textTransform: "uppercase" }}>📉 Pre-Retrain Baseline</Typography>
                        {item.old_model_performance ? (
                          <Stack direction="row" spacing={1.5} flexWrap="wrap">
                            {Object.entries(item.old_model_performance).map(([key, val]) => (
                              <MetricBox key={key} title={key} value={val} />
                            ))}
                          </Stack>
                        ) : (
                          <Typography sx={{ fontSize: 13, color: "#475569", fontStyle: "italic" }}>No prior footprint detected.</Typography>
                        )}
                      </Box>

                      <Box>
                        <Typography variant="subtitle2" sx={{ mb: 1.5, color: "#3b82f6", fontWeight: 700, fontSize: 11, textTransform: "uppercase" }}>📈 Post-Retrain Calibrated</Typography>
                        {item.new_model_performance ? (
                          <Stack direction="row" spacing={1.5} flexWrap="wrap">
                            {Object.entries(item.new_model_performance).map(([key, val]) => (
                              <MetricBox key={key} title={key} value={val} />
                            ))}
                          </Stack>
                        ) : (
                          <Typography sx={{ fontSize: 13, color: "#475569", fontStyle: "italic" }}>Model was within safe parameters.</Typography>
                        )}
                      </Box>
                    </Box>
                  </CardContent>
                </Card>
              </motion.div>
            ))}
        </AnimatePresence>
      </Stack>
    </Box>
  );
}
