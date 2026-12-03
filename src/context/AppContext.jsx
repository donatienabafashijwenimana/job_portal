import React, { createContext, useContext, useState, useMemo, useEffect, useCallback } from "react";
import { createTheme, ThemeProvider } from "@mui/material/styles";
import CssBaseline from "@mui/material/CssBaseline";
import { api } from "../lib/api";

const AppContext = createContext();
export const useApp = () => useContext(AppContext);

const normalizeUser = (user) => {
  if (!user || typeof user !== "object" || !user.role) return null;
  return { ...user, name: user.name || user.full_name || "User" };
};

export const AppProvider = ({ children }) => {
  const [mode, setMode] = useState(() => localStorage.getItem("appMode") || "light");
  const [currentUser, setCurrentUser] = useState(null);
  const [jobs, setJobs] = useState([]);
  const [savedJobs, setSavedJobs] = useState([]);
  const [applicants, setApplicants] = useState([]);
  const [categories, setCategories] = useState([]);
  const [profile, setProfile] = useState(null);
  const [dashboardData, setDashboardData] = useState(null);
  const [adminOverview, setAdminOverview] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [apiError, setApiError] = useState("");

  const loadData = useCallback(async (user = null) => {
    setApiError("");
    try {
      const [jobsResponse, categoriesResponse] = await Promise.all([
        api.jobs.list(),
        api.categories(),
      ]);
      setJobs(jobsResponse.jobs || []);
      setCategories(categoriesResponse.categories || []);
      if (user) {
        const [applicationsResponse, profileResponse, dashboardResponse, savedJobsResponse, adminOverviewResponse] = await Promise.all([
          api.applications.list(),
          api.profile.get(),
          api.dashboard(),
          user.role === "applicant" ? api.savedJobs.list() : Promise.resolve({ jobs: [] }),
          ["admin", "officer"].includes(user.role) ? api.admin.overview() : Promise.resolve(null),
        ]);
        setApplicants(applicationsResponse.applications || []);
        setProfile(profileResponse.profile || null);
        setDashboardData(dashboardResponse || null);
        setSavedJobs(savedJobsResponse.jobs || []);
        setAdminOverview(adminOverviewResponse || null);
      } else {
        setApplicants([]);
        setProfile(null);
        setDashboardData(null);
        setSavedJobs([]);
        setAdminOverview(null);
      }
    } catch (error) {
      setApiError(error.message);
    }
  }, []);

  useEffect(() => { localStorage.setItem("appMode", mode); }, [mode]);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const session = await api.auth.session();
        if (!active) return;
        const user = normalizeUser(session.user);
        setCurrentUser(user);
        await loadData(user);
      } catch (error) {
        if (active) setApiError(error.message);
      } finally {
        if (active) setIsLoading(false);
      }
    })();
    return () => { active = false; };
  }, [loadData]);

  const login = useCallback(async (email, password) => {
    try {
      const response = await api.auth.login(email, password);
      const user = normalizeUser(response.user);
      if (!user) throw new Error("Login response did not include a valid user session.");
      setCurrentUser(user);
      await loadData(user);
      return { success: true, role: user.role };
    } catch (error) {
      return { success: false, message: error.message };
    }
  }, [loadData]);

  const register = useCallback(async (body) => {
    try {
      const response = await api.auth.register(body);
      const user = normalizeUser(response.user);
      if (!user) throw new Error("Registration response did not include a valid user session.");
      setCurrentUser(user);
      await loadData(user);
      return { success: true, role: user.role };
    } catch (error) {
      return { success: false, message: error.message };
    }
  }, [loadData]);

  const logout = useCallback(async () => {
    await api.auth.logout().catch(() => {});
    setCurrentUser(null);
    setJobs([]);
    setCategories([]);
    setApplicants([]);
    setSavedJobs([]);
    setProfile(null);
    setDashboardData(null);
    setAdminOverview(null);
  }, []);

  const addJob = useCallback(async (job) => {
    await api.jobs.create(job);
    await loadData(currentUser);
  }, [currentUser, loadData]);

  const updateJob = useCallback(async (id, updates) => {
    await api.jobs.update(id, updates);
    await loadData(currentUser);
  }, [currentUser, loadData]);

  const deleteJob = useCallback(async (id) => {
    await api.jobs.remove(id);
    await loadData(currentUser);
  }, [currentUser, loadData]);

  const addApplicant = useCallback(async (application) => {
    const response = await api.applications.submit(application);
    await loadData(currentUser);
    return response;
  }, [currentUser, loadData]);

  const updateApplicantStatus = useCallback(async (id, status) => {
    await api.applications.updateStatus(id, status);
    await loadData(currentUser);
  }, [currentUser, loadData]);

  const saveJob = useCallback(async (jobId) => {
    await api.savedJobs.save(jobId);
    await loadData(currentUser);
  }, [currentUser, loadData]);

  const removeSavedJob = useCallback(async (jobId) => {
    await api.savedJobs.remove(jobId);
    await loadData(currentUser);
  }, [currentUser, loadData]);

  const updateProfile = useCallback(async (data) => {
    const response = await api.profile.update(data);
    setProfile(response.profile || null);
    if (response.user) setCurrentUser(normalizeUser(response.user));
    return response;
  }, []);

  const changePassword = useCallback(async (data) => api.auth.changePassword(data), []);

  const uploadDocument = useCallback(async (file, documentType = "cv") => {
    const response = await api.documents.upload(file, documentType);
    const profileResponse = await api.profile.get();
    setProfile(profileResponse.profile || null);
    return response;
  }, []);

  const deleteDocument = useCallback(async (id) => {
    const response = await api.documents.remove(id);
    const profileResponse = await api.profile.get();
    setProfile(profileResponse.profile || null);
    return response;
  }, []);

  const toggleMode = () => setMode((value) => (value === "light" ? "dark" : "light"));
  const getMyJobs = () => currentUser?.role === "employer"
    ? jobs.filter((job) => Number(job.employerUserId) === Number(currentUser.id))
    : jobs;
  const getMyApplicants = () => applicants;

  const theme = useMemo(() => createTheme({
    palette: {
      mode,
      primary: { main: "#0057FF" },
      secondary: { main: "#FF6B35" },
      background: { default: mode === "dark" ? "#0D0D0D" : "#F4F6FB", paper: mode === "dark" ? "#1A1A2E" : "#FFFFFF" },
    },
    typography: { fontFamily: '"Syne", "Inter", sans-serif', h4: { fontWeight: 800 }, h5: { fontWeight: 700 }, h6: { fontWeight: 700 } },
    shape: { borderRadius: 12 },
    components: {
      MuiButton: { styleOverrides: { root: { textTransform: "none", fontWeight: 700, borderRadius: 8 } } },
      MuiDataGrid: { styleOverrides: { root: { border: "none" } } },
    },
  }), [mode]);

  return (
    <AppContext.Provider value={{
      mode, toggleMode, currentUser, isLoading, apiError, login, register, logout,
      jobs, savedJobs, saveJob, removeSavedJob, addJob, updateJob, deleteJob, applicants, addApplicant, updateApplicantStatus,
      profile, updateProfile, changePassword, uploadDocument, deleteDocument, dashboardData, adminOverview, getMyJobs, getMyApplicants,
      categories,
    }}>
      <ThemeProvider theme={theme}><CssBaseline />{children}</ThemeProvider>
    </AppContext.Provider>
  );
};
