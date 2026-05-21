import React from "react";
import { BrowserRouter, Routes, Route, Link, useLocation } from "react-router-dom";
import { ThemeProvider, createTheme, Box, Drawer, List, ListItem, ListItemIcon, ListItemText, ListItemButton } from "@mui/material";
import { QueryClient, QueryClientProvider } from "react-query";
import { motion, AnimatePresence } from "framer-motion";
import { GlobalErrorBoundary } from "./ErrorBoundary";

import DashboardIcon from "@mui/icons-material/Dashboard";
import TableChartIcon from "@mui/icons-material/TableChart";
import ShowChartIcon from "@mui/icons-material/ShowChart";
import ModelTrainingIcon from "@mui/icons-material/ModelTraining";
import PsychologyIcon from "@mui/icons-material/Psychology";
import LocalPoliceIcon from '@mui/icons-material/LocalPolice';

import Dataset from "./pages/Dataset";
import Drift from "./pages/Drift";
import Retraining from "./pages/Retraining";
import Dashboard from "./pages/Dashboard";
import Explainability from "./pages/Explainability";
import History from "./pages/History";

import "./index.css";

const queryClient = new QueryClient();

// Premium Dark Theme
const theme = createTheme({
  palette: {
    mode: "dark",
    primary: { main: "#3b82f6" }, // Royal Blue
    background: { default: "transparent", paper: "rgba(30, 41, 59, 0.7)" },
    text: { primary: "#f8fafc", secondary: "#94a3b8" }
  },
  typography: {
    fontFamily: '"Inter", "Roboto", "Helvetica", "Arial", sans-serif',
  },
  components: {
    MuiButton: {
      styleOverrides: {
        root: {
          borderRadius: 12,
          textTransform: "none",
          fontWeight: 600,
        },
      },
    },
    MuiCard: {
      styleOverrides: {
        root: {
          background: "rgba(30, 41, 59, 0.7)",
          backdropFilter: "blur(12px)",
          border: "1px solid rgba(255, 255, 255, 0.1)",
          boxShadow: "0 8px 32px rgba(0, 0, 0, 0.2)",
          color: "#f8fafc"
        }
      }
    }
  },
});

const drawerWidth = 240;

const menuItems = [
  { text: "Dashboard", icon: <DashboardIcon />, path: "/" },
  { text: "Dataset Explorer", icon: <TableChartIcon />, path: "/dataset" },
  { text: "Drift Monitoring", icon: <ShowChartIcon />, path: "/drift" },
  { text: "Retraining", icon: <ModelTrainingIcon />, path: "/retraining" },
  { text: "Explainability", icon: <PsychologyIcon />, path: "/explain" },
  { text: "Audit Log", icon: <LocalPoliceIcon />, path: "/history" },
];

function AnimatedRoutes() {
  const location = useLocation();

  return (
    <AnimatePresence mode="wait">
      <Routes location={location} key={location.pathname}>
        <Route path="/" element={
          <motion.div initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, filter: "blur(10px)" }} transition={{ duration: 0.3 }} style={{ width: "100%", height: "100%" }}>
            <Dashboard />
          </motion.div>
        } />
        <Route path="/dataset" element={
          <motion.div initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, filter: "blur(10px)" }} transition={{ duration: 0.3 }} style={{ width: "100%", height: "100%" }}>
            <Dataset />
          </motion.div>
        } />
        <Route path="/drift" element={
          <motion.div initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, filter: "blur(10px)" }} transition={{ duration: 0.3 }} style={{ width: "100%", height: "100%" }}>
            <Drift />
          </motion.div>
        } />
        <Route path="/retraining" element={
          <motion.div initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, filter: "blur(10px)" }} transition={{ duration: 0.3 }} style={{ width: "100%", height: "100%" }}>
            <Retraining />
          </motion.div>
        } />
        <Route path="/explain" element={
          <motion.div initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, filter: "blur(10px)" }} transition={{ duration: 0.3 }} style={{ width: "100%", height: "100%" }}>
            <Explainability />
          </motion.div>
        } />
        <Route path="/history" element={
          <motion.div initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, filter: "blur(10px)" }} transition={{ duration: 0.3 }} style={{ width: "100%", height: "100%" }}>
            <History />
          </motion.div>
        } />
      </Routes>
    </AnimatePresence>
  );
}

const BackgroundMesh = () => (
  <div className="bg-mesh">
    <div className="blob blob-1"></div>
    <div className="blob blob-2"></div>
    <div className="blob blob-3"></div>
  </div>
);

export default function App() {
  return (
    <GlobalErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <ThemeProvider theme={theme}>
          <BrowserRouter>
            <Box sx={{ display: "flex", minHeight: "100vh", position: "relative", overflow: "hidden", background: "#0d1117" }}>
              
              {/* Animated Premium Background */}
              <BackgroundMesh />

              {/* Premium Dark Glass Drawer */}
              <Drawer
                variant="permanent"
                sx={{
                  width: drawerWidth,
                  flexShrink: 0,
                  "& .MuiDrawer-paper": {
                    width: drawerWidth,
                    boxSizing: "border-box",
                    background: "rgba(15, 23, 42, 0.4)",
                    backdropFilter: "blur(20px)",
                    WebkitBackdropFilter: "blur(20px)",
                    borderRight: "1px solid rgba(255,255,255,0.05)",
                    boxShadow: "10px 0 30px rgba(0,0,0,0.2)"
                  },
                }}
              >
                <Box sx={{ p: 3, display: "flex", alignItems: "center", gap: 1.5 }}>
                   <LocalPoliceIcon sx={{ color: "#3b82f6", fontSize: "32px" }} />
                   <div>
                      <h2 style={{ fontSize: "18px", margin: 0, fontWeight: 800, color: "#f8fafc" }}>MLOps Guard</h2>
                      <p style={{ fontSize: "11px", margin: 0, color: "#94a3b8", fontWeight: 600, letterSpacing: "1px", textTransform: "uppercase" }}>Drift AI V3.0</p>
                   </div>
                </Box>

                <List sx={{ px: 2, mt: 2 }}>
                  {menuItems.map((item) => (
                    <ListItem disablePadding key={item.text} sx={{ mb: 1 }}>
                      <ListItemButton
                        component={Link}
                        to={item.path}
                        sx={{
                          borderRadius: "12px",
                          transition: "all 0.2s ease",
                          "&:hover": {
                            background: "rgba(59, 130, 246, 0.15)",
                            transform: "translateX(5px)",
                          },
                        }}
                      >
                        <ListItemIcon sx={{ color: "#94a3b8", minWidth: "40px" }}>{item.icon}</ListItemIcon>
                        <ListItemText 
                           primary={item.text} 
                           primaryTypographyProps={{ fontWeight: 600, fontSize: "14px", color: "#e2e8f0" }} 
                        />
                      </ListItemButton>
                    </ListItem>
                  ))}
                </List>
              </Drawer>

              <Box component="main" sx={{ flexGrow: 1, p: 4, position: "relative", zIndex: 1, overflowY: "auto", height: "100vh" }}>
                 <AnimatedRoutes />
              </Box>

            </Box>
          </BrowserRouter>
        </ThemeProvider>
      </QueryClientProvider>
    </GlobalErrorBoundary>
  );
}