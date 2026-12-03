import React from "react";
import { Box, Chip, Dialog, DialogContent, DialogTitle, Divider, IconButton, Typography } from "@mui/material";
import { Close, Event } from "@mui/icons-material";

const ApplicantInterviewDialog = ({ open, onClose, jobTitle, interviews = [] }) => (
  <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
    <DialogTitle sx={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
      Interview Details
      <IconButton onClick={onClose}><Close /></IconButton>
    </DialogTitle>
    <DialogContent dividers>
      <Typography fontWeight={700} mb={2}>{jobTitle}</Typography>
      {interviews.map((interview, index) => (
        <Box key={interview.id} py={index ? 2 : 0} borderTop={index ? "1px solid" : "none"} borderColor="divider">
          <Box display="flex" justifyContent="space-between" alignItems="center" gap={1} flexWrap="wrap">
            <Typography fontWeight={700}><Event sx={{ fontSize: 18, verticalAlign: "middle", mr: 0.5 }} />{interview.interview_type} interview</Typography>
            <Chip label={interview.status} size="small" color={interview.status === "Completed" ? "success" : interview.status === "Cancelled" ? "error" : "info"} />
          </Box>
          <Typography mt={1}><strong>Date:</strong> {interview.scheduled_at}</Typography>
          <Typography><strong>Location / link:</strong> {interview.location_or_link}</Typography>
          <Typography><strong>Interviewer:</strong> {interview.interviewer}</Typography>
          {interview.instructions && <Typography mt={1} sx={{ whiteSpace: "pre-wrap" }}><strong>Instructions:</strong> {interview.instructions}</Typography>}
          <Divider sx={{ my: 1.5 }} />
          <Typography sx={{ whiteSpace: "pre-wrap" }}><strong>Result:</strong> {interview.outcome || "No result has been recorded yet."}</Typography>
        </Box>
      ))}
    </DialogContent>
  </Dialog>
);

export default ApplicantInterviewDialog;
