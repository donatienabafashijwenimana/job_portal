import React, { useState } from "react";
import { Alert, Box, Button, TextField } from "@mui/material";
import { Link, useSearchParams } from "react-router-dom";
import { api } from "../lib/api";
import styles from "../scss/Pages.module.scss";

const ResetPasswordPage = () => {
  const [params] = useSearchParams();
  const token = params.get("token") || "";
  const [form, setForm] = useState({ password: "", confirmPassword: "" });
  const [message, setMessage] = useState("");
  const [error, setError] = useState(token ? "" : "This reset link is missing its token. Request a new link from the login page.");
  const [loading, setLoading] = useState(false);
  const [completed, setCompleted] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    setError("");
    setMessage("");
    if (!token) return setError("This reset link is missing its token. Request a new link from the login page.");
    if (form.password.length < 8 || !/[A-Za-z]/.test(form.password) || !/\d/.test(form.password)) {
      return setError("Password must be at least 8 characters and contain a letter and a number.");
    }
    if (form.password !== form.confirmPassword) return setError("Passwords do not match.");
    setLoading(true);
    try {
      const response = await api.auth.resetPassword({ token, password: form.password, confirm_password: form.confirmPassword });
      setMessage(response.message);
      setCompleted(true);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={styles.login}>
      <div className={styles.login__card}>
        <div className={styles.login__logo}>Job<span>Portal</span></div>
        <div className={styles.login__subtitle}>{completed ? "Your account is ready to use" : "Create a new secure password"}</div>
        {message && <Alert severity="success" role="status" sx={{ mb: 2 }}>{message}</Alert>}
        {error && <Alert severity="error" role="alert" sx={{ mb: 2 }}>{error}</Alert>}
        {completed ? (
          <Button component={Link} to="/login" variant="contained" size="large" fullWidth>
            Continue to login
          </Button>
        ) : token ? (
          <Box component="form" onSubmit={submit} display="flex" flexDirection="column" gap={2}>
            <TextField
              label="New Password"
              type="password"
              required
              autoComplete="new-password"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              helperText="At least 8 characters, including a letter and a number."
              fullWidth
            />
            <TextField
              label="Confirm New Password"
              type="password"
              required
              autoComplete="new-password"
              value={form.confirmPassword}
              onChange={(e) => setForm({ ...form, confirmPassword: e.target.value })}
              fullWidth
            />
            <Button type="submit" variant="contained" size="large" disabled={loading}>
              {loading ? "Resetting..." : "Reset password"}
            </Button>
          </Box>
        ) : (
          <Button component={Link} to="/login" variant="contained" size="large" fullWidth>
            Request a new reset link
          </Button>
        )}
        {!completed && <div className={styles.login__hint}><Link to="/login" className={styles.login__link}>Back to login</Link></div>}
      </div>
    </div>
  );
};

export default ResetPasswordPage;
