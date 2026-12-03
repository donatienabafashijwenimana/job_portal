import React, { useState } from "react";
import { TextField, Button, Alert, Box, Typography, FormControlLabel, RadioGroup, Radio } from "@mui/material";
import { useNavigate } from "react-router-dom";
import { useApp } from "../context/AppContext";
import styles from "../scss/Pages.module.scss";

const validateEmail = (email) => /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(email);

const SignupPage = () => {
  const { mode, register } = useApp();
  const navigate = useNavigate();
  const [role, setRole] = useState("applicant");
  const [form, setForm] = useState({
    fullName: "", email: "", phone: "", password: "", confirmPassword: "",
    companyName: "", industry: "Technology", address: "",
  });
  const [errors, setErrors] = useState({});
  const [success, setSuccess] = useState("");

  const validate = () => {
    const errs = {};
    if (!form.fullName.trim()) errs.fullName = "Full name is required";
    if (!form.email) errs.email = "Email is required";
    else if (!validateEmail(form.email)) errs.email = "Invalid email format";
    if (!form.password) errs.password = "Password is required";
    else if (form.password.length < 6) errs.password = "Password must be at least 6 characters";
    if (form.password !== form.confirmPassword) errs.confirmPassword = "Passwords do not match";
    if (role === "employer") {
      if (!form.companyName.trim()) errs.companyName = "Company name is required";
      if (!form.industry.trim()) errs.industry = "Industry is required";
      if (!form.address.trim()) errs.address = "Company address is required";
    }
    return errs;
  };

  const handleSubmit = async () => {
    const errs = validate();
    setErrors(errs);
    if (Object.keys(errs).length) return;

    const result = await register({
      role,
      full_name: form.fullName,
      email: form.email,
      phone: form.phone,
      password: form.password,
      confirm_password: form.confirmPassword,
      company_name: form.companyName,
      industry: form.industry,
      address: form.address,
    });
    if (!result.success) {
      setErrors({ email: result.message || "Registration failed" });
      return;
    }
    setSuccess("Account created! Logging you in...");
    setTimeout(() => navigate(result.role === "employer" ? "/employer/dashboard" : "/applicant/dashboard"), 800);
  };

  return (
    <div className={`${styles.login} ${styles.signup}`} style={{ background: mode === "dark" ? "#121212" : "linear-gradient(135deg, #0057FF15 0%, #FF6B3510 100%)" }}>
      <div className={styles.login__card} style={{ background: mode === "dark" ? "#1A1A2E" : "#fff" }}>
        <div className={styles.login__logo}>
          Job<span>Portal</span>
        </div>
        <div className={styles.login__subtitle}>Create your account</div>

        {/* Two Role Options */}
        <div style={{ marginBottom: "1.5rem" }}>
          <Typography variant="body1" style={{ marginBottom: "1rem", fontWeight: 600 }}>
            Sign up as:
          </Typography>
          <RadioGroup
            value={role}
            onChange={(e) => setRole(e.target.value)}
            row
            style={{ justifyContent: "space-around" }}
          >
            <FormControlLabel
              value="applicant"
              control={<Radio />}
              label={
                <Box textAlign="center">
                  <div style={{ fontSize: "1.8rem" }}>👤</div>
                  <Typography variant="body2" style={{ fontWeight: 600 }}>
                    Job Seeker
                  </Typography>
                </Box>
              }
            />
            <FormControlLabel
              value="employer"
              control={<Radio />}
              label={
                <Box textAlign="center">
                  <div style={{ fontSize: "1.8rem" }}>🏢</div>
                  <Typography variant="body2" style={{ fontWeight: 600 }}>
                    Employer
                  </Typography>
                </Box>
              }
            />
          </RadioGroup>
        </div>

        {success && <Alert severity="success" sx={{ mb: 2 }}>{success}</Alert>}

        <Box display="flex" flexDirection="column" gap={2}>
          <TextField
            label="Full Name *"
            value={form.fullName}
            onChange={(e) => { setForm({ ...form, fullName: e.target.value }); setErrors({ ...errors, fullName: "" }); }}
            error={!!errors.fullName}
            helperText={errors.fullName}
            fullWidth
          />
          <TextField
            label="Email Address"
            type="email"
            value={form.email}
            onChange={(e) => { setForm({ ...form, email: e.target.value }); setErrors({ ...errors, email: "" }); }}
            error={!!errors.email}
            helperText={errors.email}
            fullWidth
          />
          <TextField
            label="Phone Number"
            value={form.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value })}
            fullWidth
          />
          {role === "employer" && (
            <>
              <TextField
                label="Company Name *"
                value={form.companyName}
                onChange={(e) => setForm({ ...form, companyName: e.target.value })}
                error={!!errors.companyName}
                helperText={errors.companyName}
                fullWidth
              />
              <TextField
                label="Industry *"
                value={form.industry}
                onChange={(e) => setForm({ ...form, industry: e.target.value })}
                error={!!errors.industry}
                helperText={errors.industry}
                fullWidth
              />
              <TextField
                label="Company Address *"
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                error={!!errors.address}
                helperText={errors.address}
                fullWidth
              />
            </>
          )}
          <TextField
            label="Password"
            type="password"
            value={form.password}
            onChange={(e) => { setForm({ ...form, password: e.target.value }); setErrors({ ...errors, password: "" }); }}
            error={!!errors.password}
            helperText={errors.password || "At least 6 characters"}
            fullWidth
          />
          <TextField
            label="Confirm Password"
            type="password"
            value={form.confirmPassword}
            onChange={(e) => { setForm({ ...form, confirmPassword: e.target.value }); setErrors({ ...errors, confirmPassword: "" }); }}
            error={!!errors.confirmPassword}
            helperText={errors.confirmPassword}
            fullWidth
          />
          <Button variant="contained" size="large" onClick={handleSubmit} fullWidth sx={{ mt: 1 }}>
            Create Account & Login
          </Button>
        </Box>

        <div className={styles.login__hint}>
          Already have an account?{" "}
          <a href="/login" style={{ color: "#0057FF", textDecoration: "none", fontWeight: 600 }}>
            Sign in
          </a>
        </div>
      </div>
    </div>
  );
};

export default SignupPage;
