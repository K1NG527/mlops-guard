import Sidebar from "../components/Sidebar";
import Navbar from "../components/Navbar";
import { Box, Toolbar } from "@mui/material";

const MainLayout = ({ children }) => {
  return (
    <Box sx={{ display: "flex" }}>
      <Navbar />
      <Sidebar />

      <Box component="main" sx={{ flexGrow: 1, p: 3 }}>
        <Toolbar />
        {children}
      </Box>
    </Box>
  );
};

export default MainLayout;