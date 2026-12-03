<?php
declare(strict_types=1);
require __DIR__ . '/bootstrap.php';

function application_row(array $row): array
{
    $skills = decode_json_array($row['skills'] ?? '[]');
    return [
        'id' => (int) $row['id'],
        'referenceNumber' => $row['reference_number'],
        'name' => $row['full_name'],
        'email' => $row['email'],
        'phone' => $row['phone'] ?? '',
        'skills' => $skills,
        'jobId' => (int) $row['job_id'],
        'jobTitle' => $row['job_title'],
        'appliedDate' => substr($row['submitted_at'], 0, 10),
        'status' => $row['status'],
        'cvName' => $row['cv_name'],
        'cvPath' => $row['cv_path'] ?? null,
        'cvUrl' => isset($row['current_cv_id']) ? '/api/document.php?id=' . (int) $row['current_cv_id'] : null,
        'coverLetter' => $row['cover_letter'],
        'reviewerComments' => $row['reviewer_comments'],
    ];
}

function application_query(): array
{
    $user = require_auth('applicant', 'employer', 'admin', 'officer');
    $params = [];
    $where = ['1 = 1'];
    if ($user['role'] === 'applicant') {
        $where[] = 'a_user.id = ?';
        $params[] = $user['id'];
    } elseif ($user['role'] === 'employer') {
        $where[] = 'e.user_id = ?';
        $params[] = $user['id'];
    }
    $sql = 'SELECT a.*, a_user.full_name, a_user.email, a_user.phone, j.title AS job_title, d.id AS current_cv_id, d.original_name AS cv_name, d.relative_path AS cv_path,
      (SELECT JSON_ARRAYAGG(s.skill_name) FROM applicant_skills s WHERE s.applicant_id = ap.id) AS skills
      FROM applications a
      INNER JOIN applicants ap ON ap.id = a.applicant_id
      INNER JOIN users a_user ON a_user.id = ap.user_id
      INNER JOIN jobs j ON j.id = a.job_id
      INNER JOIN employers e ON e.id = j.employer_id
      LEFT JOIN documents d ON d.applicant_id = ap.id AND d.document_type = \'cv\' AND d.is_current = 1
      WHERE ' . implode(' AND ', $where) . ' ORDER BY a.submitted_at DESC';
    $statement = db()->prepare($sql);
    $statement->execute($params);
    return array_map('application_row', $statement->fetchAll());
}

if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    json_response(['success' => true, 'applications' => application_query()]);
}

$user = require_auth('applicant', 'employer', 'admin', 'officer');
$pdo = db();

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    if ($user['role'] !== 'applicant') {
        json_response(['success' => false, 'message' => 'Only applicants can submit applications.'], 403);
    }
    $jobId = filter_var($_POST['job_id'] ?? null, FILTER_VALIDATE_INT);
    $coverLetter = clean_text($_POST['cover_letter'] ?? '', 10000);
    if (!$jobId || $coverLetter === '') {
        json_response(['success' => false, 'message' => 'Job and cover letter are required.'], 422);
    }
    $uploadProvided = isset($_FILES['cv']) && (int) $_FILES['cv']['error'] !== UPLOAD_ERR_NO_FILE;
    $hasUpload = $uploadProvided && (int) $_FILES['cv']['error'] === UPLOAD_ERR_OK;
    $file = $hasUpload ? $_FILES['cv'] : null;
    $mime = null;
    $extension = null;
    $target = null;
    if ($uploadProvided && !$hasUpload) {
        json_response(['success' => false, 'message' => 'The CV upload could not be read. Please choose the file again.'], 422);
    }
    if ($hasUpload) {
        if ((int) $file['size'] > 2 * 1024 * 1024) {
            json_response(['success' => false, 'message' => 'Replacement CV must be 2MB or smaller.'], 422);
        }
        $mime = (new finfo(FILEINFO_MIME_TYPE))->file($file['tmp_name']);
        $extension = extension_for_mime($mime);
        if ($extension === null || $mime !== 'application/pdf') {
            json_response(['success' => false, 'message' => 'Replacement CV must be a PDF.'], 422);
        }
    }

    $completion = applicant_completion($pdo, (int) $user['id'], $hasUpload);
    if (!$completion['complete']) {
        json_response([
            'success' => false,
            'code' => 'PROFILE_INCOMPLETE',
            'message' => 'Complete your applicant profile before applying.',
            'missing' => $completion['missing'],
        ], 422);
    }

    $jobStatement = $pdo->prepare("SELECT id, deadline, status FROM jobs WHERE id = ? AND status = 'Published' AND opens_at <= CURRENT_DATE() AND deadline >= CURRENT_DATE()");
    $jobStatement->execute([$jobId]);
    $job = $jobStatement->fetch();
    if (!$job) {
        json_response(['success' => false, 'message' => 'This vacancy is no longer accepting applications.'], 422);
    }
    $applicantStatement = $pdo->prepare('SELECT id FROM applicants WHERE user_id = ?');
    $applicantStatement->execute([$user['id']]);
    $applicantId = (int) $applicantStatement->fetchColumn();
    if (!$applicantId) {
        json_response(['success' => false, 'message' => 'Applicant profile was not found.'], 422);
    }
    $duplicate = $pdo->prepare('SELECT id FROM applications WHERE applicant_id = ? AND job_id = ?');
    $duplicate->execute([$applicantId, $jobId]);
    if ($duplicate->fetchColumn()) {
        json_response(['success' => false, 'message' => 'You have already applied for this vacancy.'], 409);
    }

    if ($hasUpload) {
        $storedName = bin2hex(random_bytes(16)) . '.' . $extension;
        $relativePath = 'uploads/' . $storedName;
        $target = ensure_upload_dir() . '/' . $storedName;
        if (!move_uploaded_file($file['tmp_name'], $target)) {
            json_response(['success' => false, 'message' => 'The replacement CV could not be stored.'], 500);
        }
    }
    try {
        $pdo->beginTransaction();
        if ($hasUpload) {
            $pdo->prepare("UPDATE documents SET is_current = 0 WHERE applicant_id = ? AND document_type = 'cv'")->execute([$applicantId]);
            $pdo->prepare("INSERT INTO documents (applicant_id, document_type, original_name, stored_name, relative_path, mime_type, file_size) VALUES (?, 'cv', ?, ?, ?, ?, ?)")
                ->execute([$applicantId, basename($file['name']), $storedName, $relativePath, $mime, $file['size']]);
        }
        $reference = 'APP-' . strtoupper(bin2hex(random_bytes(4)));
        $pdo->prepare('INSERT INTO applications (applicant_id, job_id, reference_number, cover_letter, additional_information) VALUES (?, ?, ?, ?, ?)')
            ->execute([$applicantId, $jobId, $reference, $coverLetter, clean_text($_POST['additional_information'] ?? '', 10000) ?: null]);
        $applicationId = (int) $pdo->lastInsertId();
        $pdo->prepare('INSERT INTO application_status_history (application_id, new_status, changed_by) VALUES (?, \'Submitted\', ?)')->execute([$applicationId, $user['id']]);
        $pdo->commit();
    } catch (Throwable $exception) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        if ($target !== null) @unlink($target);
        if ($exception instanceof PDOException && isset($exception->errorInfo[1]) && (int) $exception->errorInfo[1] === 1062) {
            json_response(['success' => false, 'message' => 'You have already applied for this vacancy.'], 409);
        }
        throw $exception;
    }

    audit('create', 'application', $applicationId, (int) $user['id'], ['job_id' => $jobId]);
    json_response(['success' => true, 'id' => $applicationId, 'referenceNumber' => $reference], 201);
}

if (!in_array($_SERVER['REQUEST_METHOD'], ['PATCH', 'PUT'], true)) {
    json_response(['success' => false, 'message' => 'Method not allowed.'], 405);
}
if ($user['role'] !== 'employer') {
    json_response(['success' => false, 'message' => 'Administrators can view applications but cannot give application feedback or change status.'], 403);
}
$id = parse_id();
$data = request_json();
$statusInput = clean_text($data['status'] ?? '', 40);
$status = $statusInput === 'Hired' ? 'Selected' : $statusInput;
$allowed = ['Under Review', 'Shortlisted', 'Interview Scheduled', 'Selected', 'Rejected', 'Withdrawn'];
if (!in_array($status, $allowed, true)) {
    json_response(['success' => false, 'message' => 'Invalid application status.'], 422);
}
$comments = clean_text($data['comments'] ?? $data['reviewerComments'] ?? '', 10000);
$reason = clean_text($data['reason'] ?? '', 500);
$ownership = $user['role'] === 'employer' ? ' AND e.user_id = ?' : '';
$params = [$id];
if ($ownership !== '') {
    $params[] = $user['id'];
}
$statement = $pdo->prepare('SELECT a.id, a.status AS old_status, ap.user_id AS applicant_user_id FROM applications a INNER JOIN jobs j ON j.id = a.job_id INNER JOIN employers e ON e.id = j.employer_id INNER JOIN applicants ap ON ap.id = a.applicant_id WHERE a.id = ?' . $ownership);
$statement->execute($params);
$application = $statement->fetch();
if (!$application) {
    json_response(['success' => false, 'message' => 'Application not found or outside your account.'], 404);
}
$pdo->beginTransaction();
$pdo->prepare('UPDATE applications SET status = ?, rejection_reason = ?, reviewer_comments = ? WHERE id = ?')->execute([$status, $reason ?: null, $comments ?: null, $id]);
$pdo->prepare('INSERT INTO application_status_history (application_id, old_status, new_status, reason, comments, changed_by) VALUES (?, ?, ?, ?, ?, ?)')->execute([$id, $application['old_status'], $status, $reason ?: null, $comments ?: null, $user['id']]);
$pdo->prepare('INSERT INTO notifications (user_id, title, message, notification_type) VALUES (?, ?, ?, \'application_status\')')->execute([$application['applicant_user_id'], 'Application status updated', 'Your application status is now ' . ($status === 'Selected' ? 'Hired' : $status) . '.',]);
$pdo->commit();
audit('update_status', 'application', $id, (int) $user['id'], ['status' => $status]);
json_response(['success' => true]);
