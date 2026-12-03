import React from "react";
import {
  Box, Button, Chip, Paper, Table, TableBody, TableCell, TableHead, TableRow, Typography,
} from "@mui/material";
import { Assessment, Business, Group, History, People, Work, Print, Download } from "@mui/icons-material";
import { useApp } from "../../context/AppContext";
import styles from "../../scss/Pages.module.scss";

const STAT_CARDS = [
  { key: "users", label: "Total Users", icon: <Group />, color: "#0057FF" },
  { key: "applicants", label: "Applicants", icon: <People />, color: "#00A884" },
  { key: "employers", label: "Employers", icon: <Business />, color: "#FF6B35" },
  { key: "publishedJobs", label: "Open Jobs", icon: <Work />, color: "#9C27B0" },
  { key: "applications", label: "Applications", icon: <Assessment />, color: "#0088D1" },
  { key: "auditToday", label: "Activities Today", icon: <History />, color: "#D97706" },
];

const AdminDashboard = () => {
  const { currentUser, adminOverview } = useApp();
  const stats = adminOverview?.stats || {};
  const activity = adminOverview?.recentActivity || [];
  const saveSummary = () => {
    const blob = new Blob([JSON.stringify({ generatedAt: new Date().toISOString(), stats, activity }, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a"); link.href = url; link.download = "jobportal-admin-summary.json"; link.click(); URL.revokeObjectURL(url);
  };

  return (
    <Box className={styles.dashboard}>
      <Box display="flex" justifyContent="space-between" alignItems="center" gap={2} flexWrap="wrap" mb={0.5}>
        <Typography variant="h5">Admin Control Center</Typography>
        <Box display="flex" gap={1}><Button size="small" variant="outlined" startIcon={<Download />} onClick={saveSummary}>Save report</Button><Button size="small" variant="outlined" startIcon={<Print />} onClick={() => window.print()}>Print dashboard</Button></Box>
      </Box>
      <Typography color="text.secondary" fontSize={14} mb={3}>
        Welcome back, {currentUser?.name}. Monitor users, recruitment activity, and platform health.
      </Typography>

      <div className={styles.dashboard__stats}>
        {STAT_CARDS.map((card) => (
          <Paper key={card.key} className={styles["dashboard__stat-card"]} sx={{ borderTop: `4px solid ${card.color}` }}>
              <Box display="flex" alignItems="center" gap={1} color={card.color} mb={1}>
                {card.icon}
                <Typography fontSize={13} color="text.secondary">{card.label}</Typography>
              </Box>
              <Typography variant="h4" fontWeight={800}>{stats[card.key] ?? 0}</Typography>
          </Paper>
        ))}
      </div>

      <div className={styles["dashboard__panels"]}>
          <Paper className={styles["dashboard__panel"]} sx={{ p: 2.5, height: "100%" }}>
            <Typography fontWeight={700} mb={2}>Attention Required</Typography>
            <Box display="flex" justifyContent="space-between" py={1} borderBottom="1px solid" borderColor="divider">
              <Typography color="text.secondary">Pending employers</Typography>
              <Chip label={stats.pendingEmployers ?? 0} color={stats.pendingEmployers ? "warning" : "default"} size="small" />
            </Box>
            <Box display="flex" justifyContent="space-between" py={1} borderBottom="1px solid" borderColor="divider">
              <Typography color="text.secondary">Suspended users</Typography>
              <Chip label={stats.suspendedUsers ?? 0} color={stats.suspendedUsers ? "error" : "default"} size="small" />
            </Box>
            <Box display="flex" justifyContent="space-between" py={1}>
              <Typography color="text.secondary">Active users</Typography>
              <Chip label={stats.activeUsers ?? 0} color="success" size="small" />
            </Box>
          </Paper>
          <Paper className={styles["dashboard__panel"]} sx={{ overflow: "hidden" }}>
            <Box p={2.5} pb={1}><Typography fontWeight={700}>Recent Activity</Typography></Box>
            <Table size="small">
              <TableHead><TableRow><TableCell>Actor</TableCell><TableCell>Action</TableCell><TableCell>Entity</TableCell><TableCell>Date</TableCell></TableRow></TableHead>
              <TableBody>
                {activity.length ? activity.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell>{item.actorName}</TableCell>
                    <TableCell><Chip label={item.action.replaceAll("_", " ")} size="small" variant="outlined" /></TableCell>
                    <TableCell>{item.entity_type}{item.entityId ? ` #${item.entityId}` : ""}</TableCell>
                    <TableCell>{item.created_at}</TableCell>
                  </TableRow>
                )) : <TableRow><TableCell colSpan={4}><Typography color="text.secondary">No activity recorded yet.</Typography></TableCell></TableRow>}
              </TableBody>
            </Table>
          </Paper>
      </div>
    </Box>
  );
};

export default AdminDashboard;
