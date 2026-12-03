<?php
declare(strict_types=1);
require __DIR__ . '/bootstrap.php';

$user = require_auth('applicant', 'employer', 'admin', 'officer');
$pdo = db();

if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    $params = [$user['id']];
    $where = $user['role'] === 'applicant' ? 'a_user.id = ?' : ($user['role'] === 'employer' ? 'e.user_id = ?' : '1 = 1');
    if ($user['role'] === 'admin' || $user['role'] === 'officer') {
        $params = [];
    }
    $statement = $pdo->prepare('SELECT i.*, a.reference_number, j.title AS job_title, a_user.full_name AS applicant_name FROM interviews i INNER JOIN applications a ON a.id = i.application_id INNER JOIN applicants ap ON ap.id = a.applicant_id INNER JOIN users a_user ON a_user.id = ap.user_id INNER JOIN jobs j ON j.id = a.job_id INNER JOIN employers e ON e.id = j.employer_id WHERE ' . $where . ' ORDER BY i.scheduled_at');
    $statement->execute($params);
    json_response(['success' => true, 'interviews' => $statement->fetchAll()]);
}

if ($user['role'] !== 'employer' || !in_array($_SERVER['REQUEST_METHOD'], ['POST', 'PATCH', 'PUT'], true)) {
    json_response(['success' => false, 'message' => 'Only employers can schedule or manage interviews.'], 403);
}

if (in_array($_SERVER['REQUEST_METHOD'], ['PATCH', 'PUT'], true)) {
    $interviewId = parse_id();
    $data = request_json();
    $ownership = ' AND e.user_id = ?';
    $params = [$interviewId];
    if ($ownership !== '') $params[] = $user['id'];
    $lookup = $pdo->prepare('SELECT i.*, a.applicant_id, ap.user_id AS applicant_user_id FROM interviews i INNER JOIN applications a ON a.id = i.application_id INNER JOIN jobs j ON j.id = a.job_id INNER JOIN employers e ON e.id = j.employer_id INNER JOIN applicants ap ON ap.id = a.applicant_id WHERE i.id = ?' . $ownership);
    $lookup->execute($params);
    $interview = $lookup->fetch();
    if (!$interview) {
        json_response(['success' => false, 'message' => 'Interview not found or outside your account.'], 404);
    }
    $type = clean_text($data['interviewType'] ?? $interview['interview_type'], 20);
    $when = clean_text($data['scheduledAt'] ?? $interview['scheduled_at'], 30);
    $location = clean_text($data['locationOrLink'] ?? $interview['location_or_link'], 500);
    $interviewer = clean_text($data['interviewer'] ?? $interview['interviewer'], 190);
    $instructions = clean_text($data['instructions'] ?? $interview['instructions'] ?? '', 10000);
    $outcome = clean_text($data['outcome'] ?? $interview['outcome'] ?? '', 10000);
    $status = clean_text($data['status'] ?? $interview['status'], 20);
    if (!in_array($type, ['Physical', 'Online', 'Telephone'], true) || !in_array($status, ['Scheduled', 'Completed', 'Rescheduled', 'Cancelled', 'Missed'], true) || $location === '' || $interviewer === '') {
        json_response(['success' => false, 'message' => 'Interview details are invalid.'], 422);
    }
    $date = date_create($when);
    if (!$date || (in_array($status, ['Scheduled', 'Rescheduled'], true) && $date < new DateTimeImmutable())) {
        json_response(['success' => false, 'message' => 'Scheduled interview date must be in the future.'], 422);
    }
    $pdo->prepare('UPDATE interviews SET interview_type = ?, scheduled_at = ?, location_or_link = ?, interviewer = ?, instructions = ?, outcome = ?, status = ? WHERE id = ?')
        ->execute([$type, $date->format('Y-m-d H:i:s'), $location, $interviewer, $instructions ?: null, $outcome ?: null, $status, $interviewId]);
    if (in_array($status, ['Scheduled', 'Rescheduled'], true)) {
        $pdo->prepare("UPDATE applications SET status = 'Interview Scheduled' WHERE id = ?")->execute([$interview['application_id']]);
    }
    $pdo->prepare("INSERT INTO notifications (user_id, title, message, notification_type) VALUES (?, 'Interview updated', ?, 'interview')")
        ->execute([$interview['applicant_user_id'], 'Your interview has been updated to ' . $status . '.']);
    audit('update', 'interview', $interviewId, (int) $user['id'], ['status' => $status, 'application_id' => (int) $interview['application_id']]);
    json_response(['success' => true, 'message' => 'Interview updated successfully.']);
}
$data = request_json();
$applicationId = filter_var($data['applicationId'] ?? null, FILTER_VALIDATE_INT);
$type = required_text($data, 'interviewType', 20);
$when = required_text($data, 'scheduledAt', 30);
$location = required_text($data, 'locationOrLink', 500);
$interviewer = required_text($data, 'interviewer', 190);
if (!$applicationId || !in_array($type, ['Physical', 'Online', 'Telephone'], true)) {
    json_response(['success' => false, 'message' => 'Interview details are invalid.'], 422);
}
$date = date_create($when);
if (!$date || $date < new DateTimeImmutable()) {
    json_response(['success' => false, 'message' => 'Interview date must be in the future.'], 422);
}
$params = [$applicationId];
$ownership = ' AND e.user_id = ?';
$params[] = $user['id'];
$statement = $pdo->prepare('SELECT a.id, ap.user_id AS applicant_user_id FROM applications a INNER JOIN jobs j ON j.id = a.job_id INNER JOIN employers e ON e.id = j.employer_id INNER JOIN applicants ap ON ap.id = a.applicant_id WHERE a.id = ?' . $ownership);
$statement->execute($params);
$application = $statement->fetch();
if (!$application) {
    json_response(['success' => false, 'message' => 'Application not found or outside your account.'], 404);
}
$statement = $pdo->prepare('INSERT INTO interviews (application_id, scheduled_by, interview_type, scheduled_at, location_or_link, interviewer, instructions) VALUES (?, ?, ?, ?, ?, ?, ?)');
$statement->execute([$applicationId, $user['id'], $type, $date->format('Y-m-d H:i:s'), $location, $interviewer, clean_text($data['instructions'] ?? '', 10000) ?: null]);
$id = (int) $pdo->lastInsertId();
$pdo->prepare("UPDATE applications SET status = 'Interview Scheduled' WHERE id = ?")->execute([$applicationId]);
$pdo->prepare("INSERT INTO notifications (user_id, title, message, notification_type) VALUES (?, 'Interview scheduled', ?, 'interview')")
    ->execute([$application['applicant_user_id'], 'An interview has been scheduled for your application.']);
audit('create', 'interview', $id, (int) $user['id'], ['application_id' => $applicationId]);
json_response(['success' => true, 'id' => $id], 201);
