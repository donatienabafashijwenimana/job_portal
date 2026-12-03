import React from "react";
import { Box, Typography, Paper, Button } from "@mui/material";
import { Work, People, TrendingUp, CheckCircle, Print, Download } from "@mui/icons-material";
import { useApp } from "../../context/AppContext";
import { PostingTrendsChart, IndustryPieChart, ApplicantVolumeChart, SuccessRateChart } from "../../components/Charts/Charts";
import styles from "../../scss/Pages.module.scss";

const StatCard = ({ icon, label, value, color }) => {
  return (
    <Paper className={styles["dashboard__stat-card"]} sx={{ bgcolor: `${color}15`, color }}>
      <Box display="flex" alignItems="center" gap={1} mb={1}>
        {icon}
        <Typography fontSize={13} fontWeight={600} sx={{ opacity: 0.75 }}>{label}</Typography>
      </Box>
       <div className={styles["dashboard__stat-num"]}>{value}</div>
    </Paper>
  );
};

const EmployerDashboard = () => {
  const { currentUser, dashboardData } = useApp();
  const myJobs = useApp().getMyJobs() || [];
  const myApplicants = useApp().getMyApplicants() || [];
  const dashboardStats = dashboardData?.stats || {};
  const saveSummary = () => {
    const blob = new Blob([JSON.stringify({ generatedAt: new Date().toISOString(), stats: dashboardStats }, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a"); link.href = url; link.download = "jobportal-dashboard-summary.json"; link.click(); URL.revokeObjectURL(url);
  };

  const stats = [
    { icon: <Work />, label: "Total Jobs", value: dashboardStats.jobs ?? myJobs.length, color: "#0057FF" },
    { icon: <People />, label: "Total Applicants", value: dashboardStats.applicants ?? myApplicants.length, color: "#ffa135" },
    { icon: <CheckCircle />, label: "Shortlisted", value: myApplicants.filter((a) => a.status === "Shortlisted").length, color: "#00C896" },
    { icon: <TrendingUp />, label: "Selected", value: myApplicants.filter((a) => a.status === "Selected").length, color: "#9C27B0" },
  ];

  return (
    <Box className={styles.dashboard}>
      <Box display="flex" justifyContent="space-between" alignItems="center" gap={2} flexWrap="wrap" mb={0.5}>
        <Typography variant="h5">Welcome back, {currentUser?.name}</Typography>
        <Box display="flex" gap={1}><Button size="small" variant="outlined" startIcon={<Download />} onClick={saveSummary}>Save report</Button><Button size="small" variant="outlined" startIcon={<Print />} onClick={() => window.print()}>Print</Button></Box>
      </Box>
      <Typography color="text.secondary" fontSize={14} mb={3}>Here's your recruitment overview</Typography>

      <div  className={styles.dashboard__stats}>
        {stats.map((s, i) => <StatCard key={i} {...s} />)}
      </div>

      <div className={styles.dashboard__charts}>
        <PostingTrendsChart />
        <IndustryPieChart />
        <ApplicantVolumeChart />
        <SuccessRateChart />
      </div>
    </Box>
  );
};

export default EmployerDashboard;
