<?php
declare(strict_types=1);
require __DIR__ . '/bootstrap.php';

$user = require_auth('applicant', 'employer', 'admin', 'officer');
$id = parse_id();
$statement = db()->prepare('SELECT d.*, ap_user.id AS applicant_user_id FROM documents d INNER JOIN applicants ap ON ap.id = d.applicant_id INNER JOIN users ap_user ON ap_user.id = ap.user_id WHERE d.id = ? LIMIT 1');
$statement->execute([$id]);
$document = $statement->fetch();
if (!$document) {
    json_response(['success' => false, 'message' => 'Document not found.'], 404);
}

$allowed = in_array($user['role'], ['admin', 'officer'], true)
    || ($user['role'] === 'applicant' && (int) $document['applicant_user_id'] === (int) $user['id']);
if (!$allowed && $user['role'] === 'employer') {
    $access = db()->prepare('SELECT COUNT(*) FROM applications a INNER JOIN jobs j ON j.id = a.job_id INNER JOIN employers e ON e.id = j.employer_id INNER JOIN applicants ap ON ap.id = a.applicant_id WHERE a.applicant_id = (SELECT applicant_id FROM documents WHERE id = ?) AND e.user_id = ?');
    $access->execute([$id, $user['id']]);
    $allowed = (int) $access->fetchColumn() > 0;
}
if (!$allowed) {
    json_response(['success' => false, 'message' => 'You are not authorized to access this document.'], 403);
}

$path = config()['upload_dir'] . '/' . basename($document['stored_name']);
if (!is_file($path)) {
    json_response(['success' => false, 'message' => 'Stored document is unavailable.'], 404);
}
header('Content-Type: ' . $document['mime_type']);
header('Content-Length: ' . (string) filesize($path));
header('Content-Disposition: inline; filename="' . str_replace('"', '', basename($document['original_name'])) . '"');
readfile($path);
exit;
