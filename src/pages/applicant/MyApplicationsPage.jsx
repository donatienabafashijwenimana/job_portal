import React, { useEffect, useState } from "react";
import { Box, Typography, Paper, Chip, IconButton, Tooltip, Button } from "@mui/material";
import { DataGrid } from "@mui/x-data-grid";
import { Event, Visibility } from "@mui/icons-material";
import { useApp } from "../../context/AppContext";
import CVPreview from "../../components/CVPreview";
import ApplicantInterviewDialog from "../../components/ApplicantInterviewDialog";
import { api } from "../../lib/api";

const STATUS_COLORS = {
  "Under Review": "warning",
  "Shortlisted": "info",
  "Interview Scheduled": "info",
  "Selected": "success",
  "Rejected": "error",
};

const MyApplicationsPage = () => {
  const { applicants = [], currentUser = {} } = useApp();
  const [previewOpen, setPreviewOpen] = useState(false);
  const [selectedApplicant, setSelectedApplicant] = useState(null);
  const [interviews, setInterviews] = useState([]);
  const [selectedInterview, setSelectedInterview] = useState(null);
  const [interviewError, setInterviewError] = useState("");
  // The API already scopes this list to the authenticated applicant.
  const mine = applicants;

  useEffect(() => {
    if (currentUser?.role !== "applicant") return;
    api.interviews.list()
      .then((response) => setInterviews(response.interviews || []))
      .catch((error) => setInterviewError(error.message || "Interview details could not be loaded."));
  }, [currentUser?.id, currentUser?.role]);

  const columns = [
    { field: "jobTitle", headerName: "Job Applied", flex: 1.2, minWidth: 160 },
    { field: "appliedDate", headerName: "Date Applied", width: 130 },
    { field: "cvName", headerName: "CV Submitted", flex: 1, minWidth: 140 },
    {
      field: "preview", headerName: "Preview", width: 80, sortable: false,
      renderCell: ({ row }) => (
        <Tooltip title="Preview CV">
          <IconButton 
            size="small"
            onClick={() => {
              setSelectedApplicant(row);
              setPreviewOpen(true);
            }}
          >
            <Visibility fontSize="small" />
          </IconButton>
        </Tooltip>
      ),
    },
    {
      field: "status", headerName: "Status", width: 140,
      renderCell: ({ value }) => (
        <Chip label={value} size="small" color={STATUS_COLORS[value] || "default"} />
      ),
    },
    {
      field: "interview", headerName: "Interview", width: 150, sortable: false,
      renderCell: ({ row }) => {
        const records = interviews.filter((interview) => Number(interview.application_id) === Number(row.id));
        return <Button size="small" variant={records.length ? "outlined" : "text"} startIcon={<Event />} disabled={!records.length} onClick={() => setSelectedInterview({ jobTitle: row.jobTitle, records })}>{records.length ? `View (${records.length})` : "Not scheduled"}</Button>;
      },
    },
  ];

  return (
    <Box>
      <Typography variant="h5" mb={2}>My Applications</Typography>
      {interviewError && <Typography color="error" mb={2}>{interviewError}</Typography>}

      {mine.length === 0 ? (
        <Paper sx={{ p: 4, textAlign: "center", borderRadius: 2 }}>
          <Typography color="text.secondary">You haven't applied to any jobs yet. Browse jobs to get started!</Typography>
        </Paper>
      ) : (
        <Paper sx={{ height: 460, borderRadius: 2, overflow: "hidden" }}>
          <DataGrid
            rows={mine}
            columns={columns}
            pageSizeOptions={[5, 10]}
            initialState={{ pagination: { paginationModel: { pageSize: 10 } } }}
            disableRowSelectionOnClick
            sx={{ border: 0 }}
          />
        </Paper>
      )}
      <CVPreview 
        open={previewOpen} 
        onClose={() => setPreviewOpen(false)} 
        applicant={selectedApplicant}
      />
      <ApplicantInterviewDialog open={!!selectedInterview} onClose={() => setSelectedInterview(null)} jobTitle={selectedInterview?.jobTitle} interviews={selectedInterview?.records} />
    </Box>
  );
};

export default MyApplicationsPage;
