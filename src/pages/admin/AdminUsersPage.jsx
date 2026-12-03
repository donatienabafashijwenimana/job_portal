import React, { useCallback, useEffect, useState } from "react";
import {
  Alert, Box, Button, Chip, CircularProgress, IconButton, MenuItem, Paper, TextField, Typography,
} from "@mui/material";
import DeleteIcon from "@mui/icons-material/Delete";
import { DataGrid } from "@mui/x-data-grid";
import { api } from "../../lib/api";
import { useApp } from "../../context/AppContext";
import { DeleteDialog } from "../../components/Dialogs/Dialogs";

const ROLE_OPTIONS = ["All", "admin", "officer", "employer", "applicant"];
const STATUS_OPTIONS = ["All", "active", "suspended", "deactivated"];
const STATUS_COLORS = { active: "success", suspended: "warning", deactivated: "error" };

const AdminUsersPage = ({ roleFilter = "All" }) => {
  const { currentUser } = useApp();
  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState("");
  const [role, setRole] = useState(roleFilter);
  const [status, setStatus] = useState("All");
  const [loading, setLoading] = useState(true);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const visibleRole = roleFilter !== "All" ? roleFilter : role;
  const showAllApplicants = roleFilter === "applicant";

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const requestedRole = roleFilter !== "All" ? roleFilter : role;
      const response = await api.admin.users({
        search: showAllApplicants ? "" : search,
        role: requestedRole === "All" ? "" : requestedRole,
        status: showAllApplicants || status === "All" ? "" : status,
      });
      setUsers(response.users || []);
    } catch (loadError) {
      setError(loadError.message || "Users could not be loaded.");
    } finally {
      setLoading(false);
    }
  }, [role, roleFilter, search, showAllApplicants, status]);

  useEffect(() => { loadUsers(); }, [loadUsers]);

  const deleteUser = async () => {
    if (!deleteTarget) return;
    setDeletingId(deleteTarget.id);
    setMessage("");
    setError("");
    try {
      await api.admin.removeUser(deleteTarget.id);
      setDeleteTarget(null);
      setMessage("User deleted successfully.");
      await loadUsers();
    } catch (deleteError) {
      setError(deleteError.message || "User could not be deleted.");
    } finally {
      setDeletingId(null);
    }
  };

  const commonColumns = [
    { field: "email", headerName: "Email", flex: 1.2, minWidth: 210 },
    { field: "phone", headerName: "Phone", width: 145, renderCell: ({ value }) => value || "—" },
    { field: "status", headerName: "Account Status", width: 140, renderCell: ({ value }) => <Chip label={value} color={STATUS_COLORS[value] || "default"} size="small" /> },
  ];

  const roleColumns = visibleRole === "applicant" ? [
    { field: "full_name", headerName: "Applicant", flex: 1, minWidth: 170 },
    { field: "applicant_number", headerName: "Applicant No.", width: 140, renderCell: ({ value }) => value || "—" },
    ...commonColumns,
    { field: "preferred_industry", headerName: "Preferred Industry", flex: 1, minWidth: 160, renderCell: ({ value }) => value || "—" },
    { field: "desired_position", headerName: "Desired Position", flex: 1, minWidth: 160, renderCell: ({ value }) => value || "—" },
    { field: "applicationCount", headerName: "Applications", width: 115 },
  ] : visibleRole === "employer" ? [
    { field: "company_name", headerName: "Company", flex: 1, minWidth: 180, renderCell: ({ value }) => value || "—" },
    { field: "employer_number", headerName: "Employer No.", width: 140, renderCell: ({ value }) => value || "—" },
    ...commonColumns,
    { field: "industry", headerName: "Industry", flex: 1, minWidth: 150, renderCell: ({ value }) => value || "—" },
    { field: "verification_status", headerName: "Verification", width: 125, renderCell: ({ value }) => value || "—" },
    { field: "jobCount", headerName: "Jobs", width: 85 },
  ] : [
    { field: "full_name", headerName: "Name", flex: 1, minWidth: 170 },
    ...commonColumns,
    { field: "role", headerName: "Role", width: 115, renderCell: ({ value }) => <Chip label={value} size="small" variant="outlined" /> },
    { field: "last_login_at", headerName: "Last Login", flex: 1, minWidth: 160, renderCell: ({ value }) => value || "Never" },
    { field: "created_at", headerName: "Created", flex: 1, minWidth: 155 },
  ];

  const columns = [
    ...roleColumns,
    {
      field: "actions", headerName: "Delete", width: 90, sortable: false,
      renderCell: ({ row }) => {
        const deletable = currentUser?.role === "admin" && ["applicant", "employer"].includes(row.role);
        const ownAccount = Number(row.id) === Number(currentUser?.id);
        return deletable && !ownAccount ? (
          <IconButton color="error" aria-label={`Delete ${row.full_name}`} disabled={deletingId === row.id} onClick={() => setDeleteTarget(row)}>
            <DeleteIcon />
          </IconButton>
        ) : "—";
      },
    },
  ];

  const displayedUsers = users.filter((user) => (
    roleFilter === "All" || user.role === roleFilter
  ));

  return (
    <Box>
      <Typography variant="h5" mb={0.5}>{roleFilter === "applicant" ? "Applicants" : roleFilter === "employer" ? "Employers" : "Manage Users"}</Typography>
      <Typography color="text.secondary" fontSize={14} mb={2}>{roleFilter === "applicant" ? "Review applicant accounts and delete them when necessary." : roleFilter === "employer" ? "Review employer accounts and delete them when necessary." : "Review accounts. Applicant and employer accounts can be deleted; account editing is disabled."}</Typography>
      {message && <Alert severity="success" sx={{ mb: 2 }} onClose={() => setMessage("")}>{message}</Alert>}
      {error && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError("")}>{error}</Alert>}
      <Box display="flex" gap={2} flexWrap="wrap" mb={2}>
        {!showAllApplicants && <TextField label="Search name, email, company" size="small" value={search} onChange={(event) => setSearch(event.target.value)} sx={{ minWidth: 260 }} />}
        {!roleFilter || roleFilter === "All" ? <TextField select label="Role" size="small" value={role} onChange={(event) => setRole(event.target.value)} sx={{ minWidth: 140 }}>{ROLE_OPTIONS.map((value) => <MenuItem key={value} value={value}>{value}</MenuItem>)}</TextField> : <Chip label={`Role: ${roleFilter}`} variant="outlined" />}
        {!showAllApplicants && <TextField select label="Status" size="small" value={status} onChange={(event) => setStatus(event.target.value)} sx={{ minWidth: 150 }}>{STATUS_OPTIONS.map((value) => <MenuItem key={value} value={value}>{value}</MenuItem>)}</TextField>}
        <Button variant="outlined" onClick={loadUsers}>Refresh</Button>
      </Box>
      {loading ? <Box display="flex" justifyContent="center" py={8}><CircularProgress /></Box> : <Paper sx={{ height: 560, borderRadius: 2, overflow: "hidden" }}><DataGrid rows={displayedUsers} columns={columns} getRowId={(row) => row.id} pageSizeOptions={[10, 25, 50]} initialState={{ pagination: { paginationModel: { pageSize: 10 } } }} disableRowSelectionOnClick sx={{ border: 0 }} /></Paper>}
      <DeleteDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={deleteUser}
        itemName={deleteTarget ? `${deleteTarget.full_name} (${deleteTarget.role})` : "user"}
      />
    </Box>
  );
};

export default AdminUsersPage;
