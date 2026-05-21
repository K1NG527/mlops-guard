// ============================================================
// Dashboard.jsx — Dark Mode System Health Overview
// ============================================================

import React, { useEffect, useState } from "react";
import { getSystemStatus, getModelHistory } from "../services/api";
import { motion } from "framer-motion";

import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from "recharts";

const cardVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.4 } },
};

export default function Dashboard() {
  const [status, setStatus] = useState(null);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [statusRes, historyRes] = await Promise.all([
          getSystemStatus(),
          getModelHistory(),
        ]);
        setStatus(statusRes.data);
        setHistory(historyRes.data.history || []);
      } catch (err) {
        console.error("Dashboard load error:", err);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  const perfTrend = history
    .map((h, idx) => {
      const perf = h.new_model_performance;
      if (!perf) return null;
      return {
        event: `#${idx + 1}`,
        R2: perf.R2 ?? null,
        MAE: perf.MAE ?? null,
        RMSE: perf.RMSE ?? null,
        Accuracy: perf.Accuracy ?? null,
      };
    })
    .filter(Boolean);

  const Card = ({ title, children, accent }) => (
    <motion.div
      variants={cardVariants}
      initial="hidden"
      animate="visible"
      style={{
        background: "rgba(30, 41, 59, 0.7)",
        backdropFilter: "blur(12px)",
        padding: "24px",
        borderRadius: "20px",
        boxShadow: "0px 8px 30px rgba(0,0,0,0.2)",
        border: "1px solid rgba(255,255,255,0.1)",
        marginBottom: "24px",
        borderLeft: accent ? `5px solid ${accent}` : "1px solid rgba(255,255,255,0.1)",
      }}
    >
      <h3 style={{ margin: "0 0 16px", fontSize: "18px", color: "#f8fafc" }}>{title}</h3>
      {children}
    </motion.div>
  );

  const StatCard = ({ label, value, sub, color }) => (
    <motion.div
      whileHover={{ scale: 1.03 }}
      style={{
        background: "rgba(15, 23, 42, 0.4)",
        border: "1px solid rgba(255,255,255,0.05)",
        borderRadius: "16px",
        padding: "20px",
        flex: 1,
        minWidth: "200px",
        textAlign: "center",
      }}
    >
      <p style={{ margin: 0, fontSize: "13px", color: "#94a3b8", textTransform: "uppercase", fontWeight: 700 }}>{label}</p>
      <p style={{ margin: "8px 0 0", fontSize: "36px", fontWeight: 800, color: color || "#f8fafc" }}>{value}</p>
      {sub && <p style={{ margin: "6px 0 0", fontSize: "12px", color: "#64748b", fontWeight: 600 }}>{sub}</p>}
    </motion.div>
  );

  if (loading) {
    return (
      <div style={{ padding: "30px", maxWidth: "1200px", margin: "0 auto" }}>
        <h2 style={{ fontSize: "36px", color: "#f8fafc" }}>📊 Dashboard</h2>
        <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} style={{ color: "#94a3b8" }}>
          Loading system status...
        </motion.p>
      </div>
    );
  }

  const lastEvent = status?.last_event;
  const hasDrift =
    lastEvent?.dataset_drift_detected ||
    lastEvent?.psi_drift_detected ||
    lastEvent?.ai_drift_detected;

  return (
    <div style={{ maxWidth: "1200px", margin: "0 auto" }}>
      <motion.div
        initial={{ opacity: 0, x: -20 }}
        animate={{ opacity: 1, x: 0 }}
        style={{ marginBottom: "24px" }}
      >
        <h2 style={{ fontSize: "36px", margin: 0, color: "#f8fafc", fontWeight: 800, letterSpacing: "-1px" }}>
          📊 Dashboard Overview
        </h2>
        <p style={{ color: "#94a3b8", margin: "8px 0 0", fontSize: "15px" }}>
          System health overview showing model status, drift events, and performance trends.
        </p>
      </motion.div>

      {/* Alert Banner */}
      {lastEvent && hasDrift && (
        <motion.div
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: "auto" }}
          style={{
            background: "rgba(124, 45, 18, 0.2)", border: "1px solid rgba(234, 88, 12, 0.4)",
            borderRadius: "16px", padding: "16px 20px",
            marginBottom: "24px",
            display: "flex", alignItems: "center", gap: "10px",
          }}
        >
          <span style={{ fontSize: "24px" }}>⚠️</span>
          <div>
            <b style={{ color: "#fdba74" }}>Drift Detected</b>
            <p style={{ margin: "4px 0 0", color: "#fb923c", fontSize: "14px" }}>{lastEvent.retrain_reason}</p>
          </div>
        </motion.div>
      )}

      {/* Stats Row */}
      <div style={{ display: "flex", gap: "16px", flexWrap: "wrap", marginBottom: "24px" }}>
        <StatCard label="Model Status" value={status?.model_loaded ? "Active" : "None"} color={status?.model_loaded ? "#4ade80" : "#f87171"} sub={status?.latest_model_type || ""} />
        <StatCard label="Model Version" value={status?.latest_model_version ?? "—"} sub={status?.latest_task_type || ""} color="#93c5fd" />
        <StatCard label="Retrain Events" value={status?.total_retrain_events ?? 0} color="#60a5fa" />
        <StatCard label="Drift Events" value={status?.total_drift_events ?? 0} color={status?.total_drift_events > 0 ? "#fb923c" : "#4ade80"} />
      </div>

      {/* Latest Performance */}
      {status?.latest_performance && (
        <Card title="🎯 Latest Model Performance" accent="#3b82f6">
          <div style={{ display: "flex", gap: "14px", flexWrap: "wrap" }}>
            {Object.entries(status.latest_performance)
              .filter(([key]) => key !== "cv_score")
              .map(([key, val]) => (
                <motion.div
                  key={key}
                  whileHover={{ scale: 1.05 }}
                  style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)", padding: "14px 20px", borderRadius: "12px", textAlign: "center", minWidth: "100px" }}
                >
                  <p style={{ margin: 0, fontSize: "12px", color: "#94a3b8", fontWeight: 600 }}>{key}</p>
                  <p style={{ margin: "4px 0 0", fontWeight: 800, fontSize: "20px", color: "#f8fafc" }}>
                    {typeof val === "number" ? val.toFixed(4) : val}
                  </p>
                </motion.div>
              ))}
          </div>
        </Card>
      )}

      {/* Performance Trend Chart */}
      {perfTrend.length > 1 && (
        <Card title="📈 Model Performance Trend" accent="#4ade80">
          <div style={{ width: "100%", height: 350 }}>
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={perfTrend} margin={{ top: 20, right: 30, left: 20, bottom: 10 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.1)" />
                <XAxis dataKey="event" stroke="rgba(255,255,255,0.2)" tick={{ fill: "#94a3b8" }} />
                <YAxis stroke="rgba(255,255,255,0.2)" tick={{ fill: "#94a3b8" }} />
                <Tooltip cursor={{ fill: "rgba(255,255,255,0.05)" }} contentStyle={{ background: "rgba(15,23,42,0.9)", border: "1px solid rgba(255,255,255,0.1)", color: "#f8fafc", borderRadius: "8px" }} />
                <Legend wrapperStyle={{ paddingTop: "20px" }} />
                {perfTrend[0]?.R2 !== null && <Line type="monotone" dataKey="R2" stroke="#60a5fa" strokeWidth={3} dot={{ r: 4 }} activeDot={{ r: 6 }} />}
                {perfTrend[0]?.RMSE !== null && <Line type="monotone" dataKey="RMSE" stroke="#f87171" strokeWidth={3} dot={{ r: 4 }} activeDot={{ r: 6 }} />}
                {perfTrend[0]?.MAE !== null && <Line type="monotone" dataKey="MAE" stroke="#fb923c" strokeWidth={3} dot={{ r: 4 }} activeDot={{ r: 6 }} />}
                {perfTrend[0]?.Accuracy !== null && <Line type="monotone" dataKey="Accuracy" stroke="#4ade80" strokeWidth={3} dot={{ r: 4 }} activeDot={{ r: 6 }} />}
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Card>
      )}

      {/* Getting Started */}
      {!status?.model_loaded && history.length === 0 && (
        <Card title="🚀 Getting Started" accent="#a855f7">
          <p style={{ color: "#94a3b8", fontSize: "15px" }}>No models or history found yet. Start by:</p>
          <ol style={{ color: "#cbd5e1", lineHeight: 2, fontSize: "15px", fontWeight: 500 }}>
            <li>Go to <b>Dataset Explorer</b> and upload a CSV file</li>
            <li>Go to <b>Drift Monitoring</b> to detect drift</li>
            <li>Or go to <b>Retraining</b> to manually train a model</li>
          </ol>
        </Card>
      )}
    </div>
  );
}