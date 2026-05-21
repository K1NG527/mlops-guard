// ============================================================
// Dataset.jsx — Dark Mode Glassmorphism & Schema Detection
// ============================================================

import { useState } from "react";
import { Button, Card, CardContent, Typography, Box, Chip, Stack } from "@mui/material";
import { DataGrid } from "@mui/x-data-grid";
import { motion } from "framer-motion";
import { uploadDataset, detectSchema } from "../services/api";

const cardVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.4 } },
};

// Moved outside to prevent React 19 remount bugs
const TypeBadge = ({ type }) => {
  const colors = {
    numeric: { bg: "rgba(59, 130, 246, 0.2)", color: "#93c5fd" },
    categorical: { bg: "rgba(168, 85, 247, 0.2)", color: "#d8b4fe" },
    datetime: { bg: "rgba(34, 197, 94, 0.2)", color: "#86efac" },
    id: { bg: "rgba(148, 163, 184, 0.2)", color: "#cbd5e1" },
  };
  const c = colors[type] || colors.id;
  return (
    <Chip
      label={type}
      size="small"
      sx={{ background: c.bg, color: c.color, fontWeight: 700, fontSize: 11, border: `1px solid ${c.color}40` }}
    />
  );
};

const Dataset = () => {
  const [rows, setRows] = useState([]);
  const [columns, setColumns] = useState([]);
  const [schema, setSchema] = useState(null);
  const [rawFile, setRawFile] = useState(null);
  const [loading, setLoading] = useState(false);

  const handleUpload = async (event) => {
    try {
      const file = event.target.files[0];
      if (!file) return;
      setRawFile(file);
      setLoading(true);

      const previewResponse = await uploadDataset(file);
      
      if (previewResponse.data.error) {
        setRows([]);
        setColumns([]);
        setSchema({ error: previewResponse.data.error });
        return;
      }

      const preview = previewResponse.data.preview;
      const cols = previewResponse.data.columns;

      // BUGFIX: More robust row formatting
      if (!cols || cols.length === 0 || !preview || !preview[cols[0]]) {
        throw new Error("Invalid preview format from backend");
      }

      const indices = Object.keys(preview[cols[0]]);
      const formattedRows = indices.map((idx) => {
        let row = { id: idx };
        cols.forEach((col) => { 
          row[col] = preview[col][idx]; 
        });
        return row;
      });

      setRows(formattedRows);
      setColumns(cols.map((col) => ({ field: col, headerName: col, flex: 1, minWidth: 150 })));

      const schemaRes = await detectSchema(file);
      setSchema(schemaRes.data);
    } catch (error) {
      console.error(error);
      alert("Upload failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Box sx={{ maxWidth: 1200, margin: "0 auto" }}>
      <motion.div initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }}>
        <Typography variant="h4" sx={{ mb: 1, fontWeight: 800, color: "#f8fafc" }}>🗃️ Dataset Explorer</Typography>
        <Typography sx={{ color: "#94a3b8", mb: 3 }}>
          Upload a CSV to preview data, auto-detect column types, and identify target options.
        </Typography>
      </motion.div>

      {/* Upload Card */}
      <motion.div variants={cardVariants} initial="hidden" animate="visible">
        <Card sx={{ maxWidth: 500 }}>
          <CardContent>
            <Typography variant="h6" sx={{ mb: 2, color: "#f8fafc" }}>Upload Dataset</Typography>
            <Button variant="contained" component="label" disabled={loading} sx={{ background: "linear-gradient(135deg, #3b82f6 0%, #2563eb 100%)" }}>
              {loading ? "Analyzing..." : "Select CSV File"}
              <input hidden type="file" accept=".csv" onChange={handleUpload} />
            </Button>
            {rawFile && (
              <Typography sx={{ mt: 2, color: "#4ade80", fontWeight: 600 }}>✅ {rawFile.name}</Typography>
            )}
          </CardContent>
        </Card>
      </motion.div>

      {/* Schema Detection */}
      {schema && (
        <motion.div variants={cardVariants} initial="hidden" animate="visible">
          <Card sx={{ mt: 3 }}>
            <CardContent>
              {schema.error ? (
                <Box sx={{ p: 2, background: "rgba(239, 68, 68, 0.1)", border: "1px solid rgba(239, 68, 68, 0.3)", borderRadius: 3 }}>
                  <Typography color="#fca5a5" fontWeight={600}>❌ Schema Detection Failed: {schema.error}</Typography>
                </Box>
              ) : (
                <>
                  <Typography variant="h6" sx={{ mb: 2, color: "#f8fafc" }}>🧬 Auto-Detected Schema</Typography>

                  <Box sx={{ display: "flex", gap: 2, flexWrap: "wrap", mb: 3 }}>
                    <Box sx={{ p: 2, borderRadius: 3, background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)", textAlign: "center", minWidth: 100 }}>
                      <Typography sx={{ fontSize: 12, color: "#94a3b8", textTransform: "uppercase", fontWeight: 700 }}>Rows</Typography>
                      <Typography sx={{ fontWeight: "bold", fontSize: 24, color: "#f8fafc" }}>{schema.rows}</Typography>
                    </Box>
                    <Box sx={{ p: 2, borderRadius: 3, background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)", textAlign: "center", minWidth: 100 }}>
                      <Typography sx={{ fontSize: 12, color: "#94a3b8", textTransform: "uppercase", fontWeight: 700 }}>Columns</Typography>
                      <Typography sx={{ fontWeight: "bold", fontSize: 24, color: "#f8fafc" }}>{schema.total_columns}</Typography>
                    </Box>
                    <Box sx={{ p: 2, borderRadius: 3, background: "rgba(59, 130, 246, 0.1)", border: "1px solid rgba(59, 130, 246, 0.2)", textAlign: "center", minWidth: 100 }}>
                      <Typography sx={{ fontSize: 12, color: "#93c5fd", textTransform: "uppercase", fontWeight: 700 }}>Numeric</Typography>
                      <Typography sx={{ fontWeight: "bold", fontSize: 24, color: "#bfdbfe" }}>{schema.numerical_columns?.length || 0}</Typography>
                    </Box>
                    <Box sx={{ p: 2, borderRadius: 3, background: "rgba(168, 85, 247, 0.1)", border: "1px solid rgba(168, 85, 247, 0.2)", textAlign: "center", minWidth: 100 }}>
                      <Typography sx={{ fontSize: 12, color: "#d8b4fe", textTransform: "uppercase", fontWeight: 700 }}>Categorical</Typography>
                      <Typography sx={{ fontWeight: "bold", fontSize: 24, color: "#e9d5ff" }}>{schema.categorical_columns?.length || 0}</Typography>
                    </Box>
                  </Box>

                  <Typography variant="subtitle2" sx={{ mb: 1, color: "#94a3b8" }}>Column Details:</Typography>
                  <Box sx={{ overflowX: "auto", borderRadius: "12px", border: "1px solid rgba(255,255,255,0.1)" }}>
                    <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13, background: "rgba(15, 23, 42, 0.4)" }}>
                      <thead>
                        <tr style={{ background: "rgba(255,255,255,0.05)", borderBottom: "1px solid rgba(255,255,255,0.1)" }}>
                          <th style={{ padding: 12, textAlign: "left", color: "#f8fafc" }}>Column</th>
                          <th style={{ padding: 12, textAlign: "left", color: "#f8fafc" }}>Type</th>
                          <th style={{ padding: 12, textAlign: "left", color: "#f8fafc" }}>Data Type</th>
                          <th style={{ padding: 12, textAlign: "left", color: "#f8fafc" }}>Missing</th>
                          <th style={{ padding: 12, textAlign: "left", color: "#f8fafc" }}>Sample</th>
                        </tr>
                      </thead>
                      <tbody>
                        {schema.columns?.map((col, idx) => {
                          let colType = "numeric";
                          if (schema.categorical_columns?.includes(col)) colType = "categorical";
                          else if (schema.datetime_columns?.includes(col)) colType = "datetime";
                          else if (schema.id_columns?.includes(col)) colType = "id";

                          return (
                            <tr key={idx} style={{ borderBottom: "1px solid rgba(255,255,255,0.05)" }}>
                              <td style={{ padding: 12, fontWeight: 600, color: "#e2e8f0" }}>{col}</td>
                              <td style={{ padding: 12 }}><TypeBadge type={colType} /></td>
                              <td style={{ padding: 12, color: "#94a3b8" }}>{schema.dtypes?.[col] || "—"}</td>
                              <td style={{ padding: 12 }}>
                                <span style={{
                                  color: (schema.missing_values?.[col] || 0) > 0 ? "#f87171" : "#4ade80",
                                  fontWeight: 600,
                                }}>
                                  {schema.missing_values?.[col] || 0}
                                </span>
                              </td>
                              <td style={{ padding: 12, color: "#64748b", maxWidth: 200, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                                {(schema.sample_values?.[col] || []).join(", ")}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </Box>

                  {schema.target_options?.length > 0 && (
                    <Box sx={{ mt: 3 }}>
                      <Typography variant="subtitle2" sx={{ mb: 1.5, color: "#94a3b8" }}>
                        🎯 Suggested Target Columns:
                      </Typography>
                      <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                        {schema.target_options.map((col) => (
                          <Chip key={col} label={col} sx={{ background: "rgba(59, 130, 246, 0.15)", color: "#93c5fd", border: "1px solid rgba(59, 130, 246, 0.3)", fontWeight: 600 }} />
                        ))}
                      </Stack>
                    </Box>
                  )}
                </>
              )}
            </CardContent>
          </Card>
        </motion.div>
      )}

      {/* Dataset Preview */}
      {rows.length > 0 && (
        <motion.div variants={cardVariants} initial="hidden" animate="visible">
          <Card sx={{ mt: 3 }}>
            <CardContent>
              <Typography variant="h6" sx={{ mb: 2, color: "#f8fafc" }}>Dataset Preview</Typography>
              <div style={{ height: 400, width: "100%" }}>
                <DataGrid 
                  rows={rows} 
                  columns={columns} 
                  sx={{
                    border: '1px solid rgba(255,255,255,0.1)',
                    '& .MuiDataGrid-cell': { borderBottom: '1px solid rgba(255,255,255,0.05)' },
                    '& .MuiDataGrid-columnHeaders': { background: 'rgba(255,255,255,0.02)', borderBottom: '1px solid rgba(255,255,255,0.1)' },
                    color: '#e2e8f0'
                  }}
                />
              </div>
            </CardContent>
          </Card>
        </motion.div>
      )}
    </Box>
  );
};

export default Dataset;