# 🏢 JobPortal Rwanda — ITLDF601 Frontend Assessment

A full React job portal with a PHP REST backend and MySQL database for Applicant, Employer, Recruitment Officer, and Administrator workflows.

## 🚀 Setup & Run

```bash
npm install
npm run dev
```

The frontend runs at http://127.0.0.1:3000 and proxies `/api` requests to PHP on port 8000.

### PHP/MySQL backend

The backend is in `api/` and uses PDO prepared statements, PHP sessions, role checks, server-side validation, secure CV storage, application history, interview records, notifications, and audit logs.

For a local MariaDB installation, configure the database and start PHP:

```bash
composer install
export JOB_PORTAL_DB_HOST=127.0.0.1
export JOB_PORTAL_DB_PORT=3306
export JOB_PORTAL_DB_NAME=job_portal
export JOB_PORTAL_DB_USER=root
export JOB_PORTAL_DB_PASSWORD=your_password
php api/seed.php
php -S 127.0.0.1:8000 -t .
```

Password reset email uses PHPMailer SMTP. Configure these server-side variables before requesting a reset (for Gmail, use an app password):

```bash
export JOB_PORTAL_SMTP_HOST=smtp.gmail.com
export JOB_PORTAL_SMTP_PORT=587
export JOB_PORTAL_SMTP_ENCRYPTION=tls
export JOB_PORTAL_SMTP_USERNAME=your-sender@example.com
export JOB_PORTAL_SMTP_PASSWORD=your-app-password
export JOB_PORTAL_SMTP_FROM_EMAIL=your-sender@example.com
export JOB_PORTAL_SMTP_FROM_NAME='JobPortal Rwanda'
export JOB_PORTAL_APP_ORIGIN=http://127.0.0.1:3000
```

The seed creates the schema, demo categories, and demo users/jobs. The React dev server is started separately with `npm run dev`.

## 🔐 Demo Credentials

| Role       | Email                | Password |
|------------|----------------------|----------|
| Applicant  | applicant@demo.com   | pass123  |
| Employer   | employer@demo.com    | pass123  |
| Admin      | admin@jobportal.test | Admin123! |

## ✅ Assessment Checklist Coverage

- ✅ Component-based React structure
- ✅ SCSS folder structure (modular)
- ✅ Dark/Light Mode theme (MUI ThemeProvider)
- ✅ Header toggle (sun/moon icon)
- ✅ Sidebar toggle (also switches theme)
- ✅ Fully working routing (React Router v6, protected)
- ✅ Smooth navigation (page-enter animation)
- ✅ Sorting on job listings (DataGrid)
- ✅ Filtering applied (search, type, industry, skill)
- ✅ Pagination implemented (DataGrid pageSizeOptions)
- ✅ Job detail modal (MUI Dialog)
- ✅ Delete confirmation dialog
- ✅ Add New job form (with edit support)
- ✅ Resume upload with preview (PDF drag & drop)
- ✅ Email validation (regex)
- ✅ Numeric salary validation
- ✅ Required field validation
- ✅ File type validation (PDF only)
- ✅ File size validation (max 2MB)
- ✅ Recharts graphs used (Bar, Pie, Area, Line)
- ✅ Application submission logic
- ✅ Responsive layout (1024/768/480px breakpoints)
- ✅ Clean modular code

## 📁 Tech Stack

React 18 · React Router v6 · MUI v5 · MUI DataGrid · Recharts · SCSS Modules · Context API
