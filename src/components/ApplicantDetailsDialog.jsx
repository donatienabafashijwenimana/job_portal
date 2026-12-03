import React, { useEffect, useState } from "react";
import {
  Alert, Box, Chip, CircularProgress, Dialog, DialogContent, DialogTitle, Divider, Grid,
  Button, IconButton, Link, MenuItem, TextField, Typography,
} from "@mui/material";
import { CheckCircle, Close, Event, HourglassEmpty, Star, Cancel, Undo } from "@mui/icons-material";
import { api } from "../lib/api";

const Value = ({ label, children }) => (
  <Box>
    <Typography variant="caption" color="text.secondary">{label}</Typography>
    <Typography sx={{ whiteSpace: "pre-wrap" }}>{children || "Not provided"}</Typography>
  </Box>
);

const nextHour = () => {
  const date = new Date();
  date.setHours(date.getHours() + 1, 0, 0, 0);
  const pad = (value) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
};

const blankInterview = () => ({
  interviewType: "Online",
  scheduledAt: nextHour(),
  locationOrLink: "",
  interviewer: "",
  instructions: "",
  outcome: "",
  status: "Scheduled",
});

const ApplicantDetailsDialog = ({ application, open, onClose, onUpdateStatus, canManageInterviews = false }) => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [actionLoading, setActionLoading] = useState("");
  const [actionMessage, setActionMessage] = useState("");
  const [interviewForm, setInterviewForm] = useState(blankInterview);
  const [editingInterviewId, setEditingInterviewId] = useState(null);
  const [interviewLoading, setInterviewLoading] = useState(false);
  const [interviewMessage, setInterviewMessage] = useState("");
  const [interviewError, setInterviewError] = useState("");

  useEffect(() => {
    if (!open || !application?.id) return;
    let active = true;
    setLoading(true);
    setError("");
    setActionMessage("");
    setInterviewMessage("");
    setInterviewError("");
    setEditingInterviewId(null);
    setInterviewForm(blankInterview());
    setData(null);
    api.applications.detail(application.id)
      .then((response) => { if (active) setData(response); })
      .catch((detailError) => { if (active) setError(detailError.message || "Applicant details could not be loaded."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [application, open]);

  const applicant = data?.applicant;
  const applicationData = data?.application;
  const statusActions = [
    { value: "Under Review", label: "Under Review", color: "warning", icon: <HourglassEmpty /> },
    { value: "Shortlisted", label: "Shortlist", color: "info", icon: <Star /> },
    { value: "Interview Scheduled", label: "Schedule Interview", color: "primary", icon: <Event /> },
    { value: "Selected", label: "Select / Hire", color: "success", icon: <CheckCircle /> },
    { value: "Rejected", label: "Reject", color: "error", icon: <Cancel /> },
    { value: "Withdrawn", label: "Withdraw", color: "inherit", icon: <Undo /> },
  ];

  const handleStatusUpdate = async (status) => {
    if (!onUpdateStatus || !applicationData?.id) return;
    setActionLoading(status);
    setError("");
    setActionMessage("");
    try {
      await onUpdateStatus(applicationData.id, status);
      setData((previous) => previous ? { ...previous, application: { ...previous.application, status } } : previous);
      setActionMessage(`Application status updated to ${status}.`);
    } catch (updateError) {
      setError(updateError.message || "Application status could not be updated.");
    } finally {
      setActionLoading("");
    }
  };

  const reloadDetails = async () => {
    const response = await api.applications.detail(application.id);
    setData(response);
  };

  const editInterview = (interview) => {
    setEditingInterviewId(interview.id);
    setInterviewForm({
      interviewType: interview.interviewType,
      scheduledAt: String(interview.scheduledAt || "").replace(" ", "T").slice(0, 16),
      locationOrLink: interview.locationOrLink || "",
      interviewer: interview.interviewer || "",
      instructions: interview.instructions || "",
      outcome: interview.outcome || "",
      status: interview.status,
    });
    setInterviewMessage("");
    setInterviewError("");
  };

  const saveInterview = async () => {
    setInterviewLoading(true);
    setInterviewMessage("");
    setInterviewError("");
    try {
      const payload = { applicationId: applicationData.id, ...interviewForm };
      if (!payload.scheduledAt || !payload.locationOrLink.trim() || !payload.interviewer.trim()) {
        throw new Error("Date, location or link, and interviewer are required.");
      }
      if (editingInterviewId) {
        await api.interviews.update(editingInterviewId, payload);
        setInterviewMessage("Interview updated successfully.");
      } else {
        await api.interviews.create(payload);
        setInterviewMessage("Interview scheduled successfully.");
      }
      await reloadDetails();
      setEditingInterviewId(null);
      setInterviewForm(blankInterview());
    } catch (saveError) {
      setInterviewError(saveError.message || "Interview could not be saved.");
    } finally {
      setInterviewLoading(false);
    }
  };

  const updateInterviewStatus = async (interview, status) => {
    setInterviewLoading(true);
    setInterviewMessage("");
    setInterviewError("");
    try {
      await api.interviews.update(interview.id, { status });
      await reloadDetails();
      setInterviewMessage(`Interview marked ${status.toLowerCase()}.`);
    } catch (statusError) {
      setInterviewError(statusError.message || "Interview status could not be updated.");
    } finally {
      setInterviewLoading(false);
    }
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle sx={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        Applicant Details
        <IconButton onClick={onClose}><Close /></IconButton>
      </DialogTitle>
      <DialogContent dividers>
        {loading && <Box display="flex" justifyContent="center" py={8}><CircularProgress /></Box>}
        {error && <Alert severity="error">{error}</Alert>}
        {applicant && (
          <Box display="flex" flexDirection="column" gap={2}>
            <Box display="flex" justifyContent="space-between" alignItems="flex-start" gap={2} flexWrap="wrap">
              <Box><Typography variant="h6">{applicant.fullName}</Typography><Typography color="text.secondary">{applicant.applicantNumber}</Typography></Box>
              <Chip label={applicationData?.status} color="primary" />
            </Box>
            <Divider />
            <Typography fontWeight={700}>Contact and Profile</Typography>
            <Grid container spacing={2}>
              <Grid item xs={12} sm={6}><Value label="Email">{applicant.email}</Value></Grid>
              <Grid item xs={12} sm={6}><Value label="Phone">{applicant.phone}</Value></Grid>
              <Grid item xs={12} sm={6}><Value label="Address">{applicant.address}</Value></Grid>
              <Grid item xs={12} sm={6}><Value label="Desired Position">{applicant.desiredPosition}</Value></Grid>
              <Grid item xs={12} sm={6}><Value label="Preferred Industry">{applicant.preferredIndustry}</Value></Grid>
              <Grid item xs={12}><Value label="Professional Bio">{applicant.bio}</Value></Grid>
              <Grid item xs={12}><Value label="Skills"><Box display="flex" gap={0.5} flexWrap="wrap">{applicant.skills?.length ? applicant.skills.map((skill) => <Chip key={skill} label={skill} size="small" variant="outlined" />) : "Not provided"}</Box></Value></Grid>
            </Grid>
            <Divider />
            <Typography fontWeight={700}>Education</Typography>
            {applicant.education?.length ? applicant.education.map((item) => <Box key={item.id} pl={1}><Typography fontWeight={600}>{item.qualification}</Typography><Typography color="text.secondary">{item.institution}{item.fieldOfStudy ? ` · ${item.fieldOfStudy}` : ""}{item.graduationDate ? ` · ${item.graduationDate}` : ""}</Typography></Box>) : <Typography color="text.secondary">No education records provided.</Typography>}
            <Divider />
            <Typography fontWeight={700}>Experience</Typography>
            {applicant.experience?.length ? applicant.experience.map((item) => <Box key={item.id} pl={1}><Typography fontWeight={600}>{item.jobTitle} — {item.employerName}</Typography><Typography color="text.secondary">{item.startDate || ""} - {item.endDate || "Present"}</Typography>{item.description && <Typography sx={{ whiteSpace: "pre-wrap" }}>{item.description}</Typography>}</Box>) : <Typography color="text.secondary">No experience records provided.</Typography>}
            <Divider />
            <Typography fontWeight={700}>Application and Documents</Typography>
            <Grid container spacing={2}>
              <Grid item xs={12} sm={6}><Value label="Applied For">{applicationData?.jobTitle}</Value></Grid>
              <Grid item xs={12} sm={6}><Value label="Reference">{applicationData?.referenceNumber}</Value></Grid>
              <Grid item xs={12}><Value label="Cover Letter">{applicationData?.coverLetter}</Value></Grid>
              <Grid item xs={12}><Box><Typography variant="caption" color="text.secondary">Documents</Typography>{applicant.documents?.length ? applicant.documents.map((document) => <Box key={document.id} display="flex" gap={1} alignItems="center"><Link href={document.url} target="_blank" rel="noreferrer">{document.originalName}</Link>{document.isCurrent && <Chip label="Current CV" size="small" color="success" />}</Box>) : <Typography>No documents provided.</Typography>}</Box></Grid>
            </Grid>
            <Divider />
            <Typography fontWeight={700}>{canManageInterviews ? "Interview Management" : "Interview Process"}</Typography>
            {interviewMessage && <Alert severity="success">{interviewMessage}</Alert>}
            {interviewError && <Alert severity="error">{interviewError}</Alert>}
            {applicant.interviews?.length ? applicant.interviews.map((interview) => <Box key={interview.id} p={1.5} border="1px solid" borderColor="divider" borderRadius={1}>
              <Box display="flex" justifyContent="space-between" alignItems="center" gap={1} flexWrap="wrap">
                <Box><Typography fontWeight={600}>{interview.interviewType} interview · {interview.scheduledAt}</Typography><Typography variant="body2" color="text.secondary">{interview.locationOrLink} · {interview.interviewer}</Typography>{interview.outcome && <Typography variant="body2" mt={0.5}>Result: {interview.outcome}</Typography>}</Box>
                <Box display="flex" alignItems="center" gap={1}><Chip label={interview.status} size="small" color={interview.status === "Scheduled" || interview.status === "Rescheduled" ? "info" : interview.status === "Completed" ? "success" : interview.status === "Cancelled" ? "error" : "default"} />{canManageInterviews && <><Button size="small" onClick={() => editInterview(interview)} disabled={interviewLoading}>Edit</Button>{interview.status !== "Cancelled" && <Button size="small" color="error" onClick={() => updateInterviewStatus(interview, "Cancelled")} disabled={interviewLoading}>Cancel</Button>}</>}</Box>
              </Box>
            </Box>) : <Typography color="text.secondary">No interview scheduled for this application.</Typography>}
            {canManageInterviews && <Box p={2} bgcolor="action.hover" borderRadius={1}>
              <Typography fontWeight={600} mb={1}>{editingInterviewId ? "Edit Interview" : "Schedule New Interview"}</Typography>
              <Grid container spacing={1.5}>
                <Grid item xs={12} sm={4}><TextField select size="small" label="Type" fullWidth value={interviewForm.interviewType} onChange={(event) => setInterviewForm((previous) => ({ ...previous, interviewType: event.target.value }))}>{["Online", "Physical", "Telephone"].map((type) => <MenuItem key={type} value={type}>{type}</MenuItem>)}</TextField></Grid>
                <Grid item xs={12} sm={8}><TextField size="small" type="datetime-local" label="Scheduled date and time" fullWidth value={interviewForm.scheduledAt} onChange={(event) => setInterviewForm((previous) => ({ ...previous, scheduledAt: event.target.value }))} InputLabelProps={{ shrink: true }} /></Grid>
                <Grid item xs={12} sm={6}><TextField size="small" label="Location or meeting link" fullWidth value={interviewForm.locationOrLink} onChange={(event) => setInterviewForm((previous) => ({ ...previous, locationOrLink: event.target.value }))} /></Grid>
                <Grid item xs={12} sm={6}><TextField size="small" label="Interviewer" fullWidth value={interviewForm.interviewer} onChange={(event) => setInterviewForm((previous) => ({ ...previous, interviewer: event.target.value }))} /></Grid>
                <Grid item xs={12} sm={4}><TextField select size="small" label="Interview status" fullWidth value={interviewForm.status} onChange={(event) => setInterviewForm((previous) => ({ ...previous, status: event.target.value }))}>{["Scheduled", "Rescheduled", "Completed", "Cancelled", "Missed"].map((status) => <MenuItem key={status} value={status}>{status}</MenuItem>)}</TextField></Grid>
                <Grid item xs={12} sm={4}><TextField size="small" label="Instructions" fullWidth value={interviewForm.instructions} onChange={(event) => setInterviewForm((previous) => ({ ...previous, instructions: event.target.value }))} /></Grid>
                <Grid item xs={12} sm={8}><TextField size="small" label="Interview result / outcome" fullWidth value={interviewForm.outcome} onChange={(event) => setInterviewForm((previous) => ({ ...previous, outcome: event.target.value }))} /></Grid>
              </Grid>
              <Box display="flex" gap={1} mt={1.5}>
                <Button variant="contained" onClick={saveInterview} disabled={interviewLoading}>{interviewLoading ? "Saving..." : editingInterviewId ? "Save Interview Changes" : "Schedule Interview"}</Button>
                {editingInterviewId && <Button color="inherit" onClick={() => { setEditingInterviewId(null); setInterviewForm(blankInterview()); }}>Cancel Edit</Button>}
              </Box>
            </Box>}
            {onUpdateStatus && <><Divider /><Typography fontWeight={700}>Application Actions</Typography>{actionMessage && <Alert severity="success">{actionMessage}</Alert>}<Box display="flex" gap={1} flexWrap="wrap">{statusActions.map((action) => <Button key={action.value} size="small" variant={applicationData?.status === action.value ? "contained" : "outlined"} color={action.color} startIcon={action.icon} disabled={!!actionLoading || applicationData?.status === action.value} onClick={() => handleStatusUpdate(action.value)}>{actionLoading === action.value ? "Saving..." : action.label}</Button>)}</Box></>}
          </Box>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default ApplicantDetailsDialog;
