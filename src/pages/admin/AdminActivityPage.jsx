import React, { useCallback, useEffect, useState } from "react";
import { Alert, Box, Button, Chip, CircularProgress, Paper, Table, TableBody, TableCell, TableHead, TableRow, TextField, Typography } from "@mui/material";
import { api } from "../../lib/api";

const AdminActivityPage = () => {
  const [logs, setLogs] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 });
  const [search, setSearch] = useState("");
  const [entity, setEntity] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadLogs = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await api.admin.auditLogs({ page: pagination.page, search, entity });
      setLogs(response.logs || []);
      setPagination(response.pagination || { page: 1, pages: 1, total: 0 });
    } catch (loadError) {
      setError(loadError.message || "Activity logs could not be loaded.");
    } finally {
      setLoading(false);
    }
  }, [entity, pagination.page, search]);

  useEffect(() => { loadLogs(); }, [loadLogs]);

  const changeFilter = (setter) => (event) => {
    setter(event.target.value);
    setPagination((previous) => ({ ...previous, page: 1 }));
  };

  return (
    <Box>
      <Typography variant="h5" mb={0.5}>Activity Logs</Typography>
      <Typography color="text.secondary" fontSize={14} mb={2}>A trace of authentication, profile, job, application, document, and administration activity.</Typography>
      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
      <Box display="flex" gap={2} flexWrap="wrap" mb={2}>
        <TextField label="Search activity" size="small" value={search} onChange={changeFilter(setSearch)} sx={{ minWidth: 240 }} />
        <TextField label="Entity type" size="small" value={entity} onChange={changeFilter(setEntity)} placeholder="user, job, application" sx={{ minWidth: 200 }} />
        <Button variant="outlined" onClick={loadLogs}>Refresh</Button>
        <Typography alignSelf="center" fontSize={13} color="text.secondary">{pagination.total || 0} event(s)</Typography>
      </Box>
      <Paper sx={{ borderRadius: 2, overflow: "hidden" }}>
        {loading ? <Box display="flex" justifyContent="center" py={8}><CircularProgress /></Box> : <Table size="small"><TableHead><TableRow><TableCell>Date</TableCell><TableCell>Actor</TableCell><TableCell>Action</TableCell><TableCell>Entity</TableCell><TableCell>Details</TableCell><TableCell>IP Address</TableCell></TableRow></TableHead><TableBody>{logs.length ? logs.map((log) => <TableRow key={log.id}><TableCell>{log.created_at}</TableCell><TableCell>{log.actorName}<br /><Typography variant="caption" color="text.secondary">{log.actor_email || "System"}</Typography></TableCell><TableCell><Chip label={log.action.replaceAll("_", " ")} size="small" variant="outlined" /></TableCell><TableCell>{log.entity_type}{log.entityId ? ` #${log.entityId}` : ""}</TableCell><TableCell>{Object.keys(log.metadata || {}).length ? JSON.stringify(log.metadata) : "—"}</TableCell><TableCell>{log.ip_address || "—"}</TableCell></TableRow>) : <TableRow><TableCell colSpan={6}><Typography color="text.secondary">No activity matches the current filters.</Typography></TableCell></TableRow>}</TableBody></Table>}
      </Paper>
      <Box display="flex" justifyContent="flex-end" alignItems="center" gap={1} mt={2}>
        <Button disabled={pagination.page <= 1} onClick={() => setPagination((previous) => ({ ...previous, page: previous.page - 1 }))}>Previous</Button>
        <Typography fontSize={13}>Page {pagination.page} of {pagination.pages}</Typography>
        <Button disabled={pagination.page >= pagination.pages} onClick={() => setPagination((previous) => ({ ...previous, page: previous.page + 1 }))}>Next</Button>
      </Box>
    </Box>
  );
};

export default AdminActivityPage;
