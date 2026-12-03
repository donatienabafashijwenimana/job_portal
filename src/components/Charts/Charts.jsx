import React from "react";
import { Typography, useTheme } from "@mui/material";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, Legend, LineChart, Line, AreaChart, Area,
} from "recharts";
import { useApp } from "../../context/AppContext";
import styles from "../../scss/Pages.module.scss";

const COLORS = ["#0057FF", "#FF6B35", "#00C896", "#FFA502", "#9C27B0"];

const ChartCard = ({ title, children }) => {
  const theme = useTheme();
  return (
    <div className={styles["dashboard__chart-card"]} style={{ background: theme.palette.background.paper }}>
      <Typography fontWeight={700} fontSize={15} mb={2}>{title}</Typography>
      {children}
    </div>
  );
};

const EmptyChart = () => <Typography color="text.secondary" align="center" py={10}>No database data yet.</Typography>;

export const PostingTrendsChart = () => {
  const theme = useTheme();
  const { dashboardData } = useApp();
  const data = dashboardData?.postingTrends || [];
  return (
    <ChartCard title="📈 Job Posting Trends">
      {data.length ? <ResponsiveContainer width="100%" height={220}><BarChart data={data}>
        <CartesianGrid strokeDasharray="3 3" stroke={theme.palette.divider} />
        <XAxis dataKey="month" tick={{ fontSize: 12 }} /><YAxis tick={{ fontSize: 12 }} /><Tooltip />
        <Bar dataKey="postings" fill="#0057FF" radius={[4, 4, 0, 0]} name="Job Postings" />
        <Bar dataKey="applications" fill="#FF6B35" radius={[4, 4, 0, 0]} name="Applications" />
      </BarChart></ResponsiveContainer> : <EmptyChart />}
    </ChartCard>
  );
};

export const IndustryPieChart = () => {
  const { dashboardData } = useApp();
  const data = dashboardData?.industries || [];
  return <ChartCard title="🏢 Top Industries Hiring">
    {data.length ? <ResponsiveContainer width="100%" height={220}><PieChart>
      <Pie data={data} cx="50%" cy="50%" outerRadius={80} dataKey="value" nameKey="name">
        {data.map((entry, index) => <Cell key={`cell-${entry.name}`} fill={COLORS[index % COLORS.length]} />)}
      </Pie><Tooltip /><Legend />
    </PieChart></ResponsiveContainer> : <EmptyChart />}
  </ChartCard>;
};

export const ApplicantVolumeChart = () => {
  const theme = useTheme();
  const { dashboardData } = useApp();
  const data = dashboardData?.postingTrends || [];
  return <ChartCard title="👥 Applicant Volume">
    {data.length ? <ResponsiveContainer width="100%" height={220}><AreaChart data={data}>
      <defs><linearGradient id="appGrad" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#0057FF" stopOpacity={0.2} /><stop offset="95%" stopColor="#0057FF" stopOpacity={0} /></linearGradient></defs>
      <CartesianGrid strokeDasharray="3 3" stroke={theme.palette.divider} /><XAxis dataKey="month" tick={{ fontSize: 12 }} /><YAxis tick={{ fontSize: 12 }} /><Tooltip />
      <Area type="monotone" dataKey="applications" stroke="#0057FF" fill="url(#appGrad)" name="Applications" />
    </AreaChart></ResponsiveContainer> : <EmptyChart />}
  </ChartCard>;
};

export const SuccessRateChart = () => {
  const { dashboardData } = useApp();
  const statuses = dashboardData?.applicationStatuses || [];
  const total = statuses.reduce((sum, item) => sum + Number(item.value), 0);
  const selected = Number(statuses.find((item) => item.name === "Selected")?.value || 0);
  const data = total ? [{ stage: "Current", rate: Number(((selected / total) * 100).toFixed(1)) }] : [];
  return <ChartCard title="✅ Application Success Rate (%)">
    {data.length ? <ResponsiveContainer width="100%" height={220}><LineChart data={data}>
      <CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="stage" /><YAxis domain={[0, 100]} /><Tooltip formatter={(value) => `${value}%`} />
      <Line type="monotone" dataKey="rate" stroke="#00C896" strokeWidth={2.5} dot={{ r: 4 }} name="Success Rate" />
    </LineChart></ResponsiveContainer> : <EmptyChart />}
  </ChartCard>;
};
