// ============================================================
// ErrorBoundary.jsx — Prevents White Screen of Death (WSoD)
// ============================================================
import React from "react";
import { Box, Typography, Button } from "@mui/material";

export class GlobalErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null, errorInfo: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error("Caught by Global Error Boundary:", error, errorInfo);
    this.setState({ errorInfo });
  }

  render() {
    if (this.state.hasError) {
      return (
        <Box sx={{ p: 4, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", minHeight: "80vh", textAlign: "center", background: "#0d1117" }}>
          <Box sx={{ background: "rgba(239, 68, 68, 0.1)", border: "1px solid rgba(239, 68, 68, 0.4)", borderRadius: 4, p: 4, maxWidth: "800px", backdropFilter: "blur(10px)" }}>
            <Typography variant="h4" sx={{ color: "#fca5a5", fontWeight: 800, mb: 1 }}>
              System Crash Intercepted
            </Typography>
            <Typography sx={{ color: "#f8fafc", mb: 3 }}>
              React encountered an unhandled rendering execution and trapped the error to prevent a blank screen.
            </Typography>
            
            <Box sx={{ background: "#1e293b", p: 2, borderRadius: 2, textAlign: "left", overflowX: "auto", mb: 3 }}>
               <Typography component="pre" sx={{ color: "#f87171", fontSize: "14px", m: 0, fontWeight: "bold" }}>
                 {this.state.error && this.state.error.toString()}
               </Typography>
               <Typography component="pre" sx={{ color: "#94a3b8", fontSize: "12px", m: 0, mt: 1 }}>
                 {this.state.errorInfo && this.state.errorInfo.componentStack}
               </Typography>
            </Box>

            <Button 
                variant="contained" 
                onClick={() => window.location.reload()}
                sx={{ background: "linear-gradient(135deg, #ef4444 0%, #b91c1c 100%)", color: "white", fontWeight: 700 }}
            >
                Reload Application
            </Button>
          </Box>
        </Box>
      );
    }
    return this.props.children;
  }
}
