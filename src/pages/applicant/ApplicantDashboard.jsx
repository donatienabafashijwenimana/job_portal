import React, { useMemo } from "react";
import {
  Box,
  Button,
  Typography,
  Paper,
  Chip,
} from "@mui/material";
import {
  Search,
  Assignment,
  CheckCircle,
  HourglassEmpty,
  Print,
} from "@mui/icons-material";
import { useApp } from "../../context/AppContext";
import styles from "../../scss/Pages.module.scss";

const StatCard = ({ icon, label, value, color }) => (
  <Paper
    elevation={0}
    className={styles["dashboard__stat-card"]}
    sx={{
      border: `1px solid ${color}30`,
    }}
  >
    <Box display="flex" justifyContent="space-between">
      <Box
        sx={{
          bgcolor: `${color}15`,
          color,
          p: 1,
          borderRadius: 2,
        }}
      >
        {icon}
      </Box>

      <Typography fontSize={12} color="text.secondary">
        {label}
      </Typography>
    </Box>

    <Typography
      fontSize="1.9rem"
      fontWeight={800}
      mt={1}
      color={color}
    >
      {value}
    </Typography>
  </Paper>
);

const ApplicantDashboard = () => {
  const { currentUser, applicants = [], jobs = [], dashboardData } = useApp();

  const myApplications = useMemo(() => {
    return applicants;
  }, [applicants]);

  const statusCounts = useMemo(() => {
    return myApplications.reduce((acc, curr) => {
      acc[curr.status] = (acc[curr.status] || 0) + 1;
      return acc;
    }, {});
  }, [myApplications]);

  const stats = [
    {
      icon: <Search />,
      label: "Available Jobs",
      value: jobs.length,
      color: "#0057FF",
    },
    {
      icon: <Assignment />,
      label: "Applied",
      value: dashboardData?.stats?.applications ?? myApplications.length,
      color: "#FF6B35",
    },
    {
      icon: <CheckCircle />,
      label: "Shortlisted",
      value: statusCounts["Shortlisted"] || 0,
      color: "#00C896",
    },
    {
      icon: <HourglassEmpty />,
      label: "Under Review",
      value: statusCounts["Under Review"] || 0,
      color: "#FFA502",
    },
  ];

  const statusColorMap = {
    "Under Review": "warning",
    Shortlisted: "info",
    Selected: "success",
    Rejected: "error",
  };

  return (
    <Box className={styles.dashboard}>
      <Typography variant="h5" mb={0.5}>
        Hello, {currentUser?.name || "User"}
      </Typography>

      <Box display="flex" justifyContent="flex-end" mb={2}>
        <Button size="small" variant="outlined" startIcon={<Print />} onClick={() => window.print()}>Print overview</Button>
      </Box>

      <Typography color="text.secondary" fontSize={14} mb={3}>
        Your job search overview
      </Typography>

      <div className={styles.dashboard__stats}>
        {stats.map((s) => (
          <div key={s.label}>
            <StatCard {...s} />
          </div>
        ))}
      </div>

      {myApplications.length > 0 && (
        <Paper className={styles["dashboard__panel"]} sx={{ p: 3, mb: 4 }}>
          <Typography fontWeight={700} mb={2}>
            Recent Applications
          </Typography>

          {myApplications.slice(0, 3).map((a) => (
            <Box
              key={a.id}
              display="flex"
              justifyContent="space-between"
              py={1.5}
              borderBottom="1px solid"
              borderColor="divider"
            >
              <Box>
                <Typography fontWeight={600}>
                  {a.jobTitle}
                </Typography>
                <Typography fontSize={12} color="text.secondary">
                  {a.appliedDate}
                </Typography>
              </Box>

              <Chip
                label={a.status}
                size="small"
                color={statusColorMap[a.status] || "default"}
              />
            </Box>
          ))}
        </Paper>
      )}

    </Box>
  );
};

export default ApplicantDashboard;
