import { Drawer, List, ListItem, ListItemButton, ListItemText, ListItemIcon, Box, Typography } from "@mui/material";
import { Link, useLocation } from "react-router-dom";

// UPDATED: Added icons and Explainability nav item
import DashboardIcon from "@mui/icons-material/Dashboard";
import ShowChartIcon from "@mui/icons-material/ShowChart";
import RefreshIcon from "@mui/icons-material/Refresh";
import StorageIcon from "@mui/icons-material/Storage";
import HistoryIcon from "@mui/icons-material/History";
import PsychologyIcon from "@mui/icons-material/Psychology";

const navItems = [
  { label: "Dashboard", path: "/", icon: <DashboardIcon /> },
  { label: "Drift Monitoring", path: "/drift", icon: <ShowChartIcon /> },
  { label: "Retraining", path: "/retraining", icon: <RefreshIcon /> },
  { label: "Dataset Explorer", path: "/dataset", icon: <StorageIcon /> },
  { label: "Explainability", path: "/explainability", icon: <PsychologyIcon /> },  // NEW
  { label: "Model History", path: "/history", icon: <HistoryIcon /> },
];

const Sidebar = () => {
  const location = useLocation();

  return (
    <Drawer variant="permanent" anchor="left">
      <Box sx={{ width: 240, pt: 8 }}>
        <Typography
          variant="caption"
          sx={{ px: 2, py: 1, color: "#999", fontWeight: 700, letterSpacing: 1 }}
        >
          NAVIGATION
        </Typography>

        <List>
          {navItems.map((item) => {
            const active = location.pathname === item.path;
            return (
              <ListItem key={item.path} disablePadding>
                <ListItemButton
                  component={Link}
                  to={item.path}
                  sx={{
                    borderRadius: "8px",
                    mx: 1,
                    mb: 0.5,
                    bgcolor: active ? "rgba(25, 118, 210, 0.12)" : "transparent",
                    "&:hover": { bgcolor: "rgba(25, 118, 210, 0.08)" },
                  }}
                >
                  <ListItemIcon sx={{ minWidth: 36, color: active ? "#1976d2" : "#666" }}>
                    {item.icon}
                  </ListItemIcon>
                  <ListItemText
                    primary={item.label}
                    primaryTypographyProps={{
                      fontWeight: active ? 700 : 400,
                      color: active ? "#1976d2" : "inherit",
                      fontSize: 14,
                    }}
                  />
                </ListItemButton>
              </ListItem>
            );
          })}
        </List>
      </Box>
    </Drawer>
  );
};

export default Sidebar;