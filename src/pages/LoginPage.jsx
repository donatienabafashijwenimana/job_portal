import React, { useState } from "react";
import { TextField, Button, Alert, Box } from "@mui/material";
import { useNavigate } from "react-router-dom";
import { useApp } from "../context/AppContext";
import styles from "../scss/Pages.module.scss";
import { api } from "../lib/api";

function LoginPage() {
  const { login, mode } = useApp();
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: "", password: "" });
  const [errors, setErrors] = useState({});
  const [authError, setAuthError] = useState("");
  const [forgotMode, setForgotMode] = useState(false);
  const [forgotMessage, setForgotMessage] = useState("");
  const [forgotLoading, setForgotLoading] = useState(false);

  const handleSubmit = async () => {
    if (!form.email || !form.password) {
      setErrors({ email: !form.email ? "Email is required" : "", password: !form.password ? "Password is required" : "" });
      return;
    }

    const result = await login(form.email, form.password);
    if (result.success) {
      navigate(result.role === "employer" ? "/employer/dashboard" : result.role === "applicant" ? "/applicant/dashboard" : "/admin/dashboard");
    } else {
      setAuthError(result.message || "Invalid email or password.");
    }
  };

  const handleForgotPassword = async (event) => {
    event?.preventDefault();
    setForgotMessage("");
    setAuthError("");
    if (!form.email.trim()) {
      setAuthError("Enter your email address first.");
      return;
    }
    setForgotLoading(true);
    try {
      const response = await api.auth.requestPasswordReset(form.email);
      setForgotMessage(response.message || "If an account exists for this email, a reset link has been sent. Check your inbox and spam folder.");
    } catch (error) {
      setAuthError(error.message === "Failed to fetch" ? "The server is not running. Start the PHP backend on port 8000 and try again." : error.message);
    } finally {
      setForgotLoading(false);
    }
  };

  return (
    <div className={styles.login}>
      <div className={styles.login__card} style={{ background: mode === "dark" ? "#1A1A2E" : "#fff" }}>
        <div className={styles.login__logo}>
          Job<span>Portal</span>
        </div>
        <div className={styles.login__subtitle}>Rwanda's #1 Recruitment Platform</div>

        {authError && !forgotMode && <Alert severity="error" sx={{ mb: 2 }}>{authError}</Alert>}

        <Box component="form" onSubmit={forgotMode ? handleForgotPassword : (event) => { event.preventDefault(); handleSubmit(); }} display="flex" flexDirection="column" gap={2}>
          <TextField
            label="Email Address"
            type="email"
            value={form.email}
            onChange={(e) => {
              setForm({ ...form, email: e.target.value });
              setForgotMessage("");
              setAuthError("");
            }}
            required
            error={!!errors.email}
            helperText={errors.email}
            fullWidth
            placeholder="you@example.com"
          />
          {!forgotMode && <TextField
            label="Password"
            type="password"
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
            error={!!errors.password}
            helperText={errors.password}
            fullWidth
          />}
          {!forgotMode && <Button type="submit"
            variant="contained"
            size="large"
            fullWidth
            sx={{ mt: 1 }}
          >
            Login
          </Button>}
          {forgotMode && <Button type="submit" variant="contained" size="large" disabled={forgotLoading} fullWidth sx={{ mt: 1 }}>
            {forgotLoading ? "Sending..." : "Send reset link"}
          </Button>}
        </Box>

        {forgotMode && forgotLoading && <Alert severity="info" role="status" sx={{ mt: 2 }}>Sending your reset link…</Alert>}
        {forgotMode && forgotMessage && <Alert severity="success" role="status" sx={{ mt: 2 }}>{forgotMessage}</Alert>}
        {forgotMode && authError && <Alert severity="error" role="alert" sx={{ mt: 2 }}>{authError}</Alert>}

        <div className={styles.login__hint}>
          <button type="button" className={styles.login__link} onClick={() => { setForgotMode(!forgotMode); setAuthError(""); setForgotMessage(""); }}>
            {forgotMode ? "Back to login" : "Forgot password?"}
          </button>
        </div>

        <div className={styles.login__hint}>
          New? <a href="/signup" style={{ color: "#0057FF", textDecoration: "none", fontWeight: 600 }}>Create account</a>
        </div>
      </div>
    </div>
  );
};

export default LoginPage;
