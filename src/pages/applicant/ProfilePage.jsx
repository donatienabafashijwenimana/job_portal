import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Box, Typography, TextField, Button, Paper, Alert, Avatar, Grid, Chip, IconButton, Divider } from "@mui/material";
import { Add, Delete, CloudUpload, CheckCircle, Warning, Edit } from "@mui/icons-material";
import { useApp } from "../../context/AppContext";

const validateEmail = (email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
const blankEducation = () => ({ qualification: "", institution: "", fieldOfStudy: "", graduationDate: "" });
const blankExperience = () => ({ employerName: "", jobTitle: "", startDate: "", endDate: "", description: "" });

const ReadOnlyField = ({ label, value }) => (
  <Box>
    <Typography variant="caption" color="text.secondary">{label}</Typography>
    <Typography sx={{ minHeight: 25 }}>{value || "Not provided"}</Typography>
  </Box>
);

const SectionHeading = ({ title, editing, onEdit, editLabel = "Edit", children }) => (
  <Box display="flex" justifyContent="space-between" alignItems="center" mb={2}>
    <Typography fontWeight={700}>{title}</Typography>
    {!editing && <Button startIcon={<Edit />} variant="outlined" size="small" onClick={onEdit}>{editLabel}</Button>}
    {children}
  </Box>
);

const SectionActions = ({ onCancel, onSave, saving, saveLabel }) => (
  <Box display="flex" justifyContent="flex-end" gap={1} mt={2}>
    <Button color="inherit" onClick={onCancel}>Cancel</Button>
    <Button variant="contained" onClick={onSave} disabled={saving}>{saving ? "Saving..." : saveLabel}</Button>
  </Box>
);

const ProfilePage = () => {
  const { currentUser, profile, updateProfile, changePassword, uploadDocument, deleteDocument } = useApp();
  const isEmployer = currentUser?.role === "employer";
  const isApplicant = currentUser?.role === "applicant";
  const profileTitle = isEmployer ? "Company Profile" : isApplicant ? "Applicant Profile" : "My Profile";
  const profileRoleLabel = isEmployer ? "Employer" : isApplicant ? "Applicant" : "Administrator";
  const [passwordForm, setPasswordForm] = useState({ currentPassword: "", newPassword: "", confirmPassword: "" });
  const [passwordError, setPasswordError] = useState("");
  const [passwordMessage, setPasswordMessage] = useState("");
  const [changingPassword, setChangingPassword] = useState(false);
  const [passwordEditing, setPasswordEditing] = useState(false);
  const [form, setForm] = useState({
    name: "", email: "", phone: "", address: "", bio: "", skills: "",
    preferred_industry: "", desired_position: "", company_name: "", industry: "",
    company_description: "", company_size: "", website: "",
  });
  const [education, setEducation] = useState([]);
  const [experience, setExperience] = useState([]);
  const [documentFile, setDocumentFile] = useState(null);
  const [sectionEditing, setSectionEditing] = useState({ personal: false, education: false, experience: false, documents: false });
  const [errors, setErrors] = useState({});
  const [saveError, setSaveError] = useState("");
  const [savedMessage, setSavedMessage] = useState("");
  const [savingSection, setSavingSection] = useState("");

  const loadProfileIntoForm = useCallback((profileData) => {
    setForm({
      name: profileData.full_name || currentUser?.name || "",
      email: profileData.email || currentUser?.email || "",
      phone: profileData.phone || currentUser?.phone || "",
      address: profileData.company_address || profileData.address || "",
      bio: profileData.bio || "",
      skills: Array.isArray(profileData.skills) ? profileData.skills.join(", ") : "",
      preferred_industry: profileData.preferred_industry || "",
      desired_position: profileData.desired_position || "",
      company_name: profileData.company_name || "",
      industry: profileData.industry || "",
      company_description: profileData.company_description || "",
      company_size: profileData.company_size || "",
      website: profileData.website || "",
    });
    setEducation((profileData.education || []).map((item) => ({ ...item })));
    setExperience((profileData.experience || []).map((item) => ({ ...item })));
  }, [currentUser]);

  useEffect(() => {
    if (!profile) return;
    loadProfileIntoForm(profile);
    setSectionEditing({ personal: false, education: false, experience: false, documents: false });
  }, [profile, loadProfileIntoForm]);

  const skills = useMemo(() => form.skills.split(",").map((skill) => skill.trim()).filter(Boolean), [form.skills]);
  const completion = profile?.completion || { complete: false, missing: ["Profile is loading"] };
  const setField = (field) => (event) => {
    setForm((previous) => ({ ...previous, [field]: event.target.value }));
    setErrors((previous) => ({ ...previous, [field]: "" }));
  };
  const updateRow = (setter, index, field) => (event) => setter((rows) => rows.map((row, rowIndex) => rowIndex === index ? { ...row, [field]: event.target.value } : row));
  const setEditing = (section, value) => setSectionEditing((previous) => ({ ...previous, [section]: value }));

  const basePayload = () => ({ ...form, location: form.address, skills });

  const validatePersonal = () => {
    const nextErrors = {};
    if (!form.name.trim()) nextErrors.name = "Name is required";
    if (!form.email.trim()) nextErrors.email = "Email is required";
    else if (!validateEmail(form.email)) nextErrors.email = "Invalid email format";
    if (!form.phone.trim()) nextErrors.phone = "Phone is required";
    if ((isEmployer || isApplicant) && !form.address.trim()) nextErrors.address = "Address is required";
    if (isEmployer) {
      if (!form.company_name.trim()) nextErrors.company_name = "Company name is required";
      if (!form.industry.trim()) nextErrors.industry = "Industry is required";
    } else if (isApplicant) {
      if (!form.bio.trim()) nextErrors.bio = "Professional bio is required";
      if (!form.preferred_industry.trim()) nextErrors.preferred_industry = "Preferred industry is required";
      if (!form.desired_position.trim()) nextErrors.desired_position = "Desired position is required";
      if (!skills.length) nextErrors.skills = "At least one skill is required";
    }
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const saveSection = async (section, payload, message) => {
    setSaveError("");
    setSavedMessage("");
    setSavingSection(section);
    try {
      await updateProfile(payload);
      setEditing(section, false);
      setSavedMessage(message);
      setTimeout(() => setSavedMessage(""), 2500);
    } catch (error) {
      setSaveError(error.message || "The section could not be saved.");
    } finally {
      setSavingSection("");
    }
  };

  const savePersonal = () => {
    if (validatePersonal()) saveSection("personal", basePayload(), "Profile details saved successfully.");
  };
  const saveEducation = () => saveSection("education", { ...basePayload(), education }, "Education saved successfully.");
  const saveExperience = () => saveSection("experience", { ...basePayload(), experience }, "Experience saved successfully.");

  const handlePasswordChange = async () => {
    setPasswordError("");
    setPasswordMessage("");
    if (!passwordForm.currentPassword || !passwordForm.newPassword || !passwordForm.confirmPassword) {
      setPasswordError("All password fields are required.");
      return;
    }
    if (passwordForm.newPassword.length < 8 || !/[A-Za-z]/.test(passwordForm.newPassword) || !/\d/.test(passwordForm.newPassword)) {
      setPasswordError("New password must be at least 8 characters and contain a letter and a number.");
      return;
    }
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      setPasswordError("New passwords do not match.");
      return;
    }
    setChangingPassword(true);
    try {
      const response = await changePassword({
        current_password: passwordForm.currentPassword,
        new_password: passwordForm.newPassword,
        confirm_password: passwordForm.confirmPassword,
      });
      setPasswordForm({ currentPassword: "", newPassword: "", confirmPassword: "" });
      setPasswordEditing(false);
      setPasswordMessage(response.message || "Password changed successfully.");
    } catch (error) {
      setPasswordError(error.message || "Password could not be changed.");
    } finally {
      setChangingPassword(false);
    }
  };

  const cancelSection = (section) => {
    if (profile) loadProfileIntoForm(profile);
    setErrors({});
    setDocumentFile(null);
    setEditing(section, false);
  };

  const saveDocuments = async () => {
    if (!documentFile) {
      setEditing("documents", false);
      return;
    }
    setSaveError("");
    setSavedMessage("");
    setSavingSection("documents");
    try {
      await uploadDocument(documentFile, "cv");
      setDocumentFile(null);
      setEditing("documents", false);
      setSavedMessage("CV/document saved successfully.");
      setTimeout(() => setSavedMessage(""), 2500);
    } catch (error) {
      setSaveError(error.message || "The document could not be saved.");
    } finally {
      setSavingSection("");
    }
  };

  const handleDeleteDocument = async (document) => {
    if (!window.confirm(`Delete ${document.originalName}?`)) return;
    setSaveError("");
    setSavingSection(`delete-${document.id}`);
    try {
      await deleteDocument(document.id);
      setSavedMessage("Document deleted successfully.");
      setTimeout(() => setSavedMessage(""), 2500);
    } catch (error) {
      setSaveError(error.message || "The document could not be deleted.");
    } finally {
      setSavingSection("");
    }
  };

  const renderPersonalView = () => <Grid container spacing={2}>
    <Grid item xs={12} md={6}><ReadOnlyField label="Full Name" value={form.name} /></Grid>
    <Grid item xs={12} md={6}><ReadOnlyField label="Email" value={form.email} /></Grid>
    <Grid item xs={12} md={6}><ReadOnlyField label="Phone" value={form.phone} /></Grid>
    {(isEmployer || isApplicant) && <Grid item xs={12} md={6}><ReadOnlyField label={isEmployer ? "Company Address" : "Address"} value={form.address} /></Grid>}
    {isEmployer ? <>
      <Grid item xs={12} md={6}><ReadOnlyField label="Company Name" value={form.company_name} /></Grid>
      <Grid item xs={12} md={6}><ReadOnlyField label="Industry" value={form.industry} /></Grid>
      <Grid item xs={12} md={6}><ReadOnlyField label="Company Size" value={form.company_size} /></Grid>
      <Grid item xs={12} md={6}><ReadOnlyField label="Website" value={form.website} /></Grid>
      <Grid item xs={12}><ReadOnlyField label="Company Description" value={form.company_description} /></Grid>
    </> : isApplicant ? <>
      <Grid item xs={12} md={6}><ReadOnlyField label="Preferred Industry" value={form.preferred_industry} /></Grid>
      <Grid item xs={12} md={6}><ReadOnlyField label="Desired Position" value={form.desired_position} /></Grid>
      <Grid item xs={12}><ReadOnlyField label="Professional Bio" value={form.bio} /></Grid>
      <Grid item xs={12}><Typography variant="caption" color="text.secondary">Skills</Typography><Box display="flex" gap={0.5} flexWrap="wrap">{skills.length ? skills.map((skill) => <Chip key={skill} label={skill} size="small" variant="outlined" />) : <Typography>No skills saved.</Typography>}</Box></Grid>
    </> : null}
  </Grid>;

  const renderPersonalEdit = () => <Grid container spacing={2}>
    <Grid item xs={12} md={6}><TextField label="Full Name *" value={form.name} onChange={setField("name")} error={!!errors.name} helperText={errors.name} fullWidth /></Grid>
    <Grid item xs={12} md={6}><TextField label="Email *" type="email" value={form.email} onChange={setField("email")} error={!!errors.email} helperText={errors.email} fullWidth /></Grid>
    <Grid item xs={12} md={6}><TextField label="Phone *" value={form.phone} onChange={setField("phone")} error={!!errors.phone} helperText={errors.phone} fullWidth /></Grid>
    {(isEmployer || isApplicant) && <Grid item xs={12} md={6}><TextField label={isEmployer ? "Company Address *" : "Address *"} value={form.address} onChange={setField("address")} error={!!errors.address} helperText={errors.address} fullWidth />}</Grid>}
    {isEmployer ? <>
      <Grid item xs={12} md={6}><TextField label="Company Name *" value={form.company_name} onChange={setField("company_name")} error={!!errors.company_name} helperText={errors.company_name} fullWidth /></Grid>
      <Grid item xs={12} md={6}><TextField label="Industry *" value={form.industry} onChange={setField("industry")} error={!!errors.industry} helperText={errors.industry} fullWidth /></Grid>
      <Grid item xs={12} md={6}><TextField label="Company Size" value={form.company_size} onChange={setField("company_size")} fullWidth /></Grid>
      <Grid item xs={12} md={6}><TextField label="Website" value={form.website} onChange={setField("website")} fullWidth /></Grid>
      <Grid item xs={12}><TextField label="Company Description" value={form.company_description} onChange={setField("company_description")} multiline rows={3} fullWidth /></Grid>
    </> : isApplicant ? <>
      <Grid item xs={12} md={6}><TextField label="Preferred Industry *" value={form.preferred_industry} onChange={setField("preferred_industry")} error={!!errors.preferred_industry} helperText={errors.preferred_industry} fullWidth /></Grid>
      <Grid item xs={12} md={6}><TextField label="Desired Position *" value={form.desired_position} onChange={setField("desired_position")} error={!!errors.desired_position} helperText={errors.desired_position} fullWidth /></Grid>
      <Grid item xs={12}><TextField label="Professional Bio *" value={form.bio} onChange={setField("bio")} error={!!errors.bio} helperText={errors.bio} multiline rows={3} fullWidth /></Grid>
      <Grid item xs={12}><TextField label="Skills * (comma separated)" value={form.skills} onChange={setField("skills")} error={!!errors.skills} helperText={errors.skills || "At least one skill is required."} fullWidth /></Grid>
    </> : null}
  </Grid>;

  return <Box>
    <Typography variant="h5" mb={3}>{profileTitle}</Typography>
    {savedMessage && <Alert severity="success" sx={{ mb: 2 }}>{savedMessage}</Alert>}
    {saveError && <Alert severity="error" sx={{ mb: 2 }}>{saveError}</Alert>}
    {isApplicant && <Alert severity={completion.complete ? "success" : "warning"} icon={completion.complete ? <CheckCircle /> : <Warning />} sx={{ mb: 3 }}>
      <Typography fontWeight={700}>{completion.complete ? "Application profile complete" : "Complete your profile before applying"}</Typography>
      {!completion.complete && <Typography variant="body2">Still required: {completion.missing.join(", ")}</Typography>}
    </Alert>}

    <Grid container spacing={3}>
      <Grid item xs={12} md={4}>
        <Paper sx={{ p: 3, borderRadius: 2, textAlign: "center" }}>
          <Avatar sx={{ width: 80, height: 80, mx: "auto", mb: 2, bgcolor: "primary.main", fontSize: "2rem", fontWeight: 700 }}>{(form.name || "U")[0].toUpperCase()}</Avatar>
          <Typography fontWeight={700} fontSize={18}>{form.name}</Typography>
          <Typography fontSize={13} color="text.secondary" mb={2}>{form.email}</Typography>
          <Chip label={profileRoleLabel} color="primary" size="small" />
        </Paper>
      </Grid>
      <Grid item xs={12} md={8}>
        <Paper sx={{ p: 3, borderRadius: 2 }}>
          <SectionHeading title="Personal Profile" editing={sectionEditing.personal} onEdit={() => setEditing("personal", true)} />
          {sectionEditing.personal ? renderPersonalEdit() : renderPersonalView()}
          {sectionEditing.personal && <SectionActions onCancel={() => cancelSection("personal")} onSave={savePersonal} saving={savingSection === "personal"} saveLabel="Save Profile" />}
        </Paper>
      </Grid>
    </Grid>

    {isApplicant && <>
      <Paper sx={{ p: 3, mt: 3, borderRadius: 2 }}>
        <SectionHeading title="Education (optional)" editing={sectionEditing.education} onEdit={() => setEditing("education", true)} />
        {!sectionEditing.education && (!education.length ? <Typography color="text.secondary">No education records saved.</Typography> : education.map((item, index) => <Box key={item.id || index} py={1.5} borderBottom={index < education.length - 1 ? "1px solid" : "none"} borderColor="divider"><Grid container spacing={2}><Grid item xs={12} md={4}><ReadOnlyField label="Qualification" value={item.qualification} /></Grid><Grid item xs={12} md={4}><ReadOnlyField label="Institution" value={item.institution} /></Grid><Grid item xs={12} md={4}><ReadOnlyField label="Field / Graduation" value={[item.fieldOfStudy, item.graduationDate].filter(Boolean).join(" · ")} /></Grid></Grid></Box>))}
        {sectionEditing.education && <>
          {!education.length && <Typography color="text.secondary" mb={2}>Add at least one education record.</Typography>}
          {education.map((item, index) => <Grid container spacing={2} key={item.id || index} sx={{ mb: 2 }}><Grid item xs={12} md={6}><TextField label="Qualification *" value={item.qualification || ""} onChange={updateRow(setEducation, index, "qualification")} fullWidth /></Grid><Grid item xs={12} md={6}><TextField label="Institution *" value={item.institution || ""} onChange={updateRow(setEducation, index, "institution")} fullWidth /></Grid><Grid item xs={12} md={4}><TextField label="Field of Study" value={item.fieldOfStudy || ""} onChange={updateRow(setEducation, index, "fieldOfStudy")} fullWidth /></Grid><Grid item xs={12} md={4}><TextField label="Graduation Date" type="date" value={item.graduationDate || ""} onChange={updateRow(setEducation, index, "graduationDate")} InputLabelProps={{ shrink: true }} fullWidth /></Grid><Grid item xs={12} md={4}><IconButton color="error" onClick={() => setEducation((rows) => rows.filter((_, rowIndex) => rowIndex !== index))}><Delete /></IconButton></Grid></Grid>)}
          <Button startIcon={<Add />} onClick={() => setEducation((rows) => [...rows, blankEducation()])}>Add education</Button>
          <SectionActions onCancel={() => cancelSection("education")} onSave={saveEducation} saving={savingSection === "education"} saveLabel="Save Education" />
        </>}
      </Paper>

      <Paper sx={{ p: 3, mt: 3, borderRadius: 2 }}>
        <SectionHeading title="Experience (optional)" editing={sectionEditing.experience} onEdit={() => setEditing("experience", true)} />
        {!sectionEditing.experience && (!experience.length ? <Typography color="text.secondary">No experience records saved.</Typography> : experience.map((item, index) => <Box key={item.id || index} py={1.5} borderBottom={index < experience.length - 1 ? "1px solid" : "none"} borderColor="divider"><Grid container spacing={2}><Grid item xs={12} md={4}><ReadOnlyField label="Employer" value={item.employerName} /></Grid><Grid item xs={12} md={4}><ReadOnlyField label="Job Title" value={item.jobTitle} /></Grid><Grid item xs={12} md={4}><ReadOnlyField label="Period" value={[item.startDate, item.endDate || "Present"].filter(Boolean).join(" - ")} /></Grid><Grid item xs={12}><ReadOnlyField label="Description" value={item.description} /></Grid></Grid></Box>))}
        {sectionEditing.experience && <>
          {!experience.length && <Typography color="text.secondary" mb={2}>Add at least one experience record.</Typography>}
          {experience.map((item, index) => <Grid container spacing={2} key={item.id || index} sx={{ mb: 2 }}><Grid item xs={12} md={6}><TextField label="Employer *" value={item.employerName || ""} onChange={updateRow(setExperience, index, "employerName")} fullWidth /></Grid><Grid item xs={12} md={6}><TextField label="Job Title *" value={item.jobTitle || ""} onChange={updateRow(setExperience, index, "jobTitle")} fullWidth /></Grid><Grid item xs={12} md={4}><TextField label="Start Date" type="date" value={item.startDate || ""} onChange={updateRow(setExperience, index, "startDate")} InputLabelProps={{ shrink: true }} fullWidth /></Grid><Grid item xs={12} md={4}><TextField label="End Date" type="date" value={item.endDate || ""} onChange={updateRow(setExperience, index, "endDate")} InputLabelProps={{ shrink: true }} fullWidth /></Grid><Grid item xs={12} md={3}><TextField label="Description" value={item.description || ""} onChange={updateRow(setExperience, index, "description")} fullWidth /></Grid><Grid item xs={12} md={1}><IconButton color="error" onClick={() => setExperience((rows) => rows.filter((_, rowIndex) => rowIndex !== index))}><Delete /></IconButton></Grid></Grid>)}
          <Button startIcon={<Add />} onClick={() => setExperience((rows) => [...rows, blankExperience()])}>Add experience</Button>
          <SectionActions onCancel={() => cancelSection("experience")} onSave={saveExperience} saving={savingSection === "experience"} saveLabel="Save Experience" />
        </>}
      </Paper>

      <Paper sx={{ p: 3, mt: 3, borderRadius: 2 }}>
        <SectionHeading title="CV and Documents" editLabel="Edit/Replace CV" editing={sectionEditing.documents} onEdit={() => setEditing("documents", true)} />
        {!sectionEditing.documents && (!profile?.documents?.length ? <Typography color="text.secondary">No documents uploaded.</Typography> : profile.documents.map((document) => <Box key={document.id} display="flex" justifyContent="space-between" alignItems="center" py={1}><Typography variant="body2">{document.originalName} {document.isCurrent && <Chip label="Current CV" size="small" color="success" sx={{ ml: 1 }} />}</Typography><Button size="small" href={document.url} target="_blank" rel="noreferrer">View</Button></Box>))}
        {sectionEditing.documents && <><Typography variant="body2" color="text.secondary" mb={2}>Upload a replacement CV. PDF, Word, JPG, and PNG files up to 5MB are accepted.</Typography><Box display="flex" gap={2} alignItems="center" flexWrap="wrap"><Button component="label" variant="outlined" startIcon={<CloudUpload />}>Choose replacement CV<input hidden type="file" accept=".pdf,.doc,.docx,.jpg,.jpeg,.png" onChange={(event) => setDocumentFile(event.target.files?.[0] || null)} /></Button>{documentFile && <Typography variant="body2">{documentFile.name}</Typography>}</Box><Divider sx={{ my: 2 }} /><Typography variant="body2" color="text.secondary">Existing documents</Typography>{(profile?.documents || []).map((document) => <Box key={document.id} display="flex" justifyContent="space-between" alignItems="center" py={1}><Typography variant="body2">{document.originalName} {document.isCurrent && <Chip label="Current CV" size="small" color="success" sx={{ ml: 1 }} />}</Typography><Box display="flex" gap={1}><Button size="small" href={document.url} target="_blank" rel="noreferrer">View</Button><Button size="small" color="error" disabled={savingSection === `delete-${document.id}`} onClick={() => handleDeleteDocument(document)}>Delete</Button></Box></Box>)}<SectionActions onCancel={() => cancelSection("documents")} onSave={saveDocuments} saving={savingSection === "documents"} saveLabel="Save Documents" /></>}
      </Paper>
    </>}
    <Paper sx={{ p: 3, mt: 3, borderRadius: 2 }}>
      <Box display="flex" justifyContent="space-between" alignItems="center">
        <Typography fontWeight={700}>Change Password</Typography>
        {!passwordEditing && <Button variant="outlined" onClick={() => { setPasswordError(""); setPasswordMessage(""); setPasswordEditing(true); }}>Change Password</Button>}
      </Box>
      {passwordMessage && <Alert severity="success" sx={{ mb: 2 }}>{passwordMessage}</Alert>}
      {passwordError && <Alert severity="error" sx={{ mb: 2 }}>{passwordError}</Alert>}
      {passwordEditing && <>
        <Grid container spacing={2} mt={0}>
          <Grid item xs={12} md={4}><TextField label="Current Password *" type="password" value={passwordForm.currentPassword} onChange={(event) => setPasswordForm((previous) => ({ ...previous, currentPassword: event.target.value }))} fullWidth /></Grid>
          <Grid item xs={12} md={4}><TextField label="New Password *" type="password" value={passwordForm.newPassword} onChange={(event) => setPasswordForm((previous) => ({ ...previous, newPassword: event.target.value }))} helperText="At least 8 characters, including a letter and number." fullWidth /></Grid>
          <Grid item xs={12} md={4}><TextField label="Confirm New Password *" type="password" value={passwordForm.confirmPassword} onChange={(event) => setPasswordForm((previous) => ({ ...previous, confirmPassword: event.target.value }))} fullWidth /></Grid>
        </Grid>
        <Box display="flex" justifyContent="flex-end" gap={1} mt={2}>
          <Button color="inherit" onClick={() => { setPasswordForm({ currentPassword: "", newPassword: "", confirmPassword: "" }); setPasswordError(""); setPasswordEditing(false); }}>Cancel</Button>
          <Button variant="contained" onClick={handlePasswordChange} disabled={changingPassword}>{changingPassword ? "Changing..." : "Save Password"}</Button>
        </Box>
      </>}
    </Paper>
  </Box>;
};

export default ProfilePage;
