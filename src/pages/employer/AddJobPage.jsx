import React, { useEffect, useMemo, useState } from "react";
import { Box, Typography, TextField, MenuItem, Button, Alert, Paper, Grid } from "@mui/material";
import { useApp } from "../../context/AppContext";
import { useNavigate, useLocation } from "react-router-dom";

const JOB_TYPES = ["Full-time", "Part-time", "Contract", "Internship", "Temporary", "Remote"];
const today = () => new Date().toISOString().slice(0, 10);

const initialForm = () => ({
  title: "", company: "", location: "", salaryMin: "", salaryMax: "", type: "", industry: "", categoryId: "",
  opensAt: today(), deadline: "", positions: 1, description: "", responsibilities: "", requirements: "",
  benefits: "", applicationProcess: "", formErrors: {},
});

const AddJobPage = () => {
  const { addJob, updateJob, currentUser, profile, categories = [], jobs = [] } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const editJob = location.state?.job || null;
  const [form, setForm] = useState(initialForm);
  const [success, setSuccess] = useState(false);
  const [submitError, setSubmitError] = useState("");

  const industries = useMemo(() => Array.from(new Set([
    ...categories.map((category) => category.industry),
    ...jobs.map((job) => job.industry),
    profile?.industry,
  ].filter(Boolean))), [categories, jobs, profile]);

  useEffect(() => {
    if (editJob) {
      setForm({
        ...initialForm(), ...editJob,
        categoryId: editJob.categoryId || "",
        opensAt: editJob.opensAt || today(),
        positions: editJob.positions || 1,
        responsibilities: (editJob.responsibilities || []).join("\n"),
        requirements: (editJob.requirements || []).join("\n"),
        benefits: (editJob.benefits || []).join("\n"),
        formErrors: {},
      });
    } else if (profile?.company_name) {
      setForm((previous) => ({ ...previous, company: profile.company_name, industry: profile.industry || previous.industry }));
    }
  }, [editJob, profile]);

  const handleChange = (field) => (event) => {
    setForm((previous) => ({ ...previous, [field]: event.target.value, formErrors: { ...previous.formErrors, [field]: "" } }));
  };

  const validate = () => {
    const errors = {};
    ["title", "company", "location", "type", "industry", "description"].forEach((field) => {
      if (!String(form[field] || "").trim()) errors[field] = "Required";
    });
    if (!form.salaryMin || Number(form.salaryMin) <= 0) errors.salaryMin = "Enter a positive amount";
    if (!form.salaryMax || Number(form.salaryMax) <= Number(form.salaryMin)) errors.salaryMax = "Must be greater than minimum salary";
    if (!form.opensAt) errors.opensAt = "Required";
    if (!form.deadline || form.deadline <= form.opensAt) errors.deadline = "Must be after the opening date";
    if (!form.responsibilities.trim()) errors.responsibilities = "Required";
    if (!form.requirements.trim()) errors.requirements = "Required";
    setForm((previous) => ({ ...previous, formErrors: errors }));
    return errors;
  };

  const handleSubmit = async () => {
    if (Object.keys(validate()).length) return;
    const jobData = {
      title: form.title.trim(), company: form.company.trim(), location: form.location.trim(),
      salaryMin: Number(form.salaryMin), salaryMax: Number(form.salaryMax), type: form.type,
      industry: form.industry, categoryId: form.categoryId ? Number(form.categoryId) : null,
      opensAt: form.opensAt, deadline: form.deadline, positions: Number(form.positions) || 1,
      description: form.description.trim(),
      responsibilities: form.responsibilities.split("\n").map((value) => value.trim()).filter(Boolean),
      requirements: form.requirements.split("\n").map((value) => value.trim()).filter(Boolean),
      benefits: form.benefits.split("\n").map((value) => value.trim()).filter(Boolean),
      applicationProcess: form.applicationProcess.trim(),
    };
    try {
      setSubmitError("");
      if (editJob) await updateJob(editJob.id, jobData);
      else await addJob(jobData);
      setSuccess(true);
      setTimeout(() => navigate("/employer/jobs"), 700);
    } catch (error) {
      setSubmitError(error.message || "Could not save this job.");
    }
  };

  return <Box>
    <Typography variant="h5">{editJob ? "Edit Job" : "Post Job"}</Typography>
    {success && <Alert severity="success">Job saved to the database.</Alert>}
    {submitError && <Alert severity="error">{submitError}</Alert>}
    <Paper sx={{ p: 3, mt: 2 }}>
      <Grid container spacing={2}>
        <Grid item xs={12} md={6}><TextField label="Title *" value={form.title} onChange={handleChange("title")} error={!!form.formErrors.title} helperText={form.formErrors.title} fullWidth /></Grid>
        <Grid item xs={12} md={6}><TextField label="Company *" value={form.company} onChange={handleChange("company")} error={!!form.formErrors.company} helperText={form.formErrors.company || "Stored in jobs.company_name"} fullWidth /></Grid>
        <Grid item xs={12} md={6}><TextField label="Location *" value={form.location} onChange={handleChange("location")} error={!!form.formErrors.location} helperText={form.formErrors.location} fullWidth /></Grid>
        <Grid item xs={12} md={3}><TextField label="Employment Type *" select value={form.type} onChange={handleChange("type")} error={!!form.formErrors.type} helperText={form.formErrors.type} fullWidth>{JOB_TYPES.map((type) => <MenuItem key={type} value={type}>{type}</MenuItem>)}</TextField></Grid>
        <Grid item xs={12} md={3}><TextField label="Positions" type="number" inputProps={{ min: 1 }} value={form.positions} onChange={handleChange("positions")} fullWidth /></Grid>
        <Grid item xs={12} md={6}><TextField label="Industry *" select value={form.industry} onChange={handleChange("industry")} error={!!form.formErrors.industry} helperText={form.formErrors.industry} fullWidth>{industries.map((industry) => <MenuItem key={industry} value={industry}>{industry}</MenuItem>)}</TextField></Grid>
        <Grid item xs={12} md={6}><TextField label="Category" select value={form.categoryId} onChange={handleChange("categoryId")} fullWidth><MenuItem value="">No category</MenuItem>{categories.map((category) => <MenuItem key={category.id} value={category.id}>{category.name} ({category.industry})</MenuItem>)}</TextField></Grid>
        <Grid item xs={12} md={3}><TextField label="Minimum Salary *" type="number" value={form.salaryMin} onChange={handleChange("salaryMin")} error={!!form.formErrors.salaryMin} helperText={form.formErrors.salaryMin} fullWidth /></Grid>
        <Grid item xs={12} md={3}><TextField label="Maximum Salary *" type="number" value={form.salaryMax} onChange={handleChange("salaryMax")} error={!!form.formErrors.salaryMax} helperText={form.formErrors.salaryMax} fullWidth /></Grid>
        <Grid item xs={12} md={3}><TextField label="Opens At *" type="date" value={form.opensAt} onChange={handleChange("opensAt")} error={!!form.formErrors.opensAt} helperText={form.formErrors.opensAt} InputLabelProps={{ shrink: true }} fullWidth /></Grid>
        <Grid item xs={12} md={3}><TextField label="Deadline *" type="date" value={form.deadline} onChange={handleChange("deadline")} error={!!form.formErrors.deadline} helperText={form.formErrors.deadline} InputLabelProps={{ shrink: true }} fullWidth /></Grid>
        <Grid item xs={12}><TextField label="Description *" multiline rows={3} value={form.description} onChange={handleChange("description")} error={!!form.formErrors.description} helperText={form.formErrors.description} fullWidth /></Grid>
        <Grid item xs={12} md={6}><TextField label="Responsibilities * (one per line)" multiline rows={4} value={form.responsibilities} onChange={handleChange("responsibilities")} error={!!form.formErrors.responsibilities} helperText={form.formErrors.responsibilities} fullWidth /></Grid>
        <Grid item xs={12} md={6}><TextField label="Requirements * (one per line)" multiline rows={4} value={form.requirements} onChange={handleChange("requirements")} error={!!form.formErrors.requirements} helperText={form.formErrors.requirements} fullWidth /></Grid>
        <Grid item xs={12} md={6}><TextField label="Benefits (one per line)" multiline rows={3} value={form.benefits} onChange={handleChange("benefits")} fullWidth /></Grid>
        <Grid item xs={12} md={6}><TextField label="Application Process" multiline rows={3} value={form.applicationProcess} onChange={handleChange("applicationProcess")} fullWidth /></Grid>
      </Grid>
      <Box mt={2}><Button onClick={handleSubmit} variant="contained">{editJob ? "Update Job" : "Submit Job"}</Button></Box>
    </Paper>
  </Box>;
};

export default AddJobPage;
