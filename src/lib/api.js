const request = async (path, options = {}) => {
  const isFormData = options.body instanceof FormData;
  const response = await fetch(`/api/${path}`, {
    credentials: "include",
    ...options,
    headers: {
      ...(isFormData ? {} : { "Content-Type": "application/json" }),
      ...(options.headers || {}),
    },
  });

  let payload;
  try {
    payload = await response.json();
  } catch {
    if (!response.ok) throw new Error(`Request failed (${response.status})`);
    throw new Error("The server returned an invalid response. Please try again later.");
  }
  if (!response.ok || payload.success === false) {
    throw new Error(payload.message || `Request failed (${response.status})`);
  }
  return payload;
};

const json = (method, body) => ({ method, body: JSON.stringify(body) });

export const api = {
  auth: {
    session: () => request("auth.php"),
    login: (email, password) => request("auth.php", json("POST", { action: "login", email, password })),
    register: (body) => request("auth.php", json("POST", { action: "register", ...body })),
    logout: () => request("auth.php", { method: "DELETE" }),
    changePassword: (body) => request("change_password.php", json("POST", body)),
    requestPasswordReset: (email) => request("password_reset.php", json("POST", { action: "request", email })),
    resetPassword: (body) => request("password_reset.php", json("POST", { action: "reset", ...body })),
  },
  jobs: {
    list: (params = {}) => {
      const query = new URLSearchParams(Object.entries(params).filter(([, value]) => value && value !== "All"));
      return request(`jobs.php${query.toString() ? `?${query}` : ""}`);
    },
    create: (body) => request("jobs.php", json("POST", body)),
    update: (id, body) => request(`jobs.php?id=${id}`, json("PUT", body)),
    remove: (id) => request(`jobs.php?id=${id}`, { method: "DELETE" }),
  },
  applications: {
    list: () => request("applications.php"),
    detail: (id) => request(`applicant_detail.php?id=${id}`),
    submit: ({ jobId, coverLetter, additionalInformation, cvFile }) => {
      const formData = new FormData();
      formData.append("job_id", jobId);
      formData.append("cover_letter", coverLetter);
      formData.append("additional_information", additionalInformation || "");
      if (cvFile) formData.append("cv", cvFile);
      return request("applications.php", { method: "POST", body: formData });
    },
    updateStatus: (id, status, comments = "", reason = "") => request(`applications.php?id=${id}`, json("PATCH", { status, comments, reason })),
  },
  interviews: {
    list: () => request("interviews.php"),
    create: (body) => request("interviews.php", json("POST", body)),
    update: (id, body) => request(`interviews.php?id=${id}`, json("PATCH", body)),
  },
  profile: {
    get: () => request("profile.php"),
    update: (body) => request("profile.php", json("PUT", body)),
  },
  documents: {
    list: () => request("documents.php"),
    upload: (file, documentType = "cv") => {
      const formData = new FormData();
      formData.append("document", file);
      formData.append("document_type", documentType);
      return request("documents.php", { method: "POST", body: formData });
    },
    remove: (id) => request(`documents.php?id=${id}`, { method: "DELETE" }),
  },
  savedJobs: {
    list: () => request("saved_jobs.php"),
    save: (jobId) => request("saved_jobs.php", json("POST", { job_id: jobId })),
    remove: (jobId) => request("saved_jobs.php", { method: "DELETE", body: JSON.stringify({ job_id: jobId }) }),
  },
  dashboard: () => request("dashboard.php"),
  categories: () => request("categories.php"),
  notifications: () => request("notifications.php"),
  admin: {
    overview: () => request("admin_overview.php"),
    users: (params = {}) => {
      const query = new URLSearchParams(Object.entries(params).filter(([, value]) => value));
      return request(`admin_users.php${query.toString() ? `?${query}` : ""}`);
    },
    removeUser: (id) => request(`admin_users.php?id=${id}`, { method: "DELETE" }),
    auditLogs: (params = {}) => {
      const query = new URLSearchParams(Object.entries(params).filter(([, value]) => value));
      return request(`audit_logs.php${query.toString() ? `?${query}` : ""}`);
    },
  },
};

export default api;
