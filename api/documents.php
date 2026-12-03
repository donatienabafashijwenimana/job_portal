<?php
declare(strict_types=1);
require __DIR__ . '/bootstrap.php';

$user = require_auth('applicant');
$pdo = db();
$applicant = $pdo->prepare('SELECT id FROM applicants WHERE user_id = ?');
$applicant->execute([$user['id']]);
$applicantId = (int) $applicant->fetchColumn();
if (!$applicantId) {
    json_response(['success' => false, 'message' => 'Applicant profile was not found.'], 422);
}

if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    $statement = $pdo->prepare('SELECT id, document_type AS documentType, original_name AS originalName, mime_type AS mimeType, file_size AS fileSize, is_current AS isCurrent, uploaded_at AS uploadedAt FROM documents WHERE applicant_id = ? ORDER BY uploaded_at DESC');
    $statement->execute([$applicantId]);
    json_response(['success' => true, 'documents' => $statement->fetchAll()]);
}

if ($_SERVER['REQUEST_METHOD'] === 'DELETE') {
    $id = parse_id();
    $statement = $pdo->prepare('SELECT id, stored_name, original_name FROM documents WHERE id = ? AND applicant_id = ?');
    $statement->execute([$id, $applicantId]);
    $document = $statement->fetch();
    if (!$document) {
        json_response(['success' => false, 'message' => 'Document not found in your account.'], 404);
    }
    $pdo->prepare('DELETE FROM documents WHERE id = ? AND applicant_id = ?')->execute([$id, $applicantId]);
    $filePath = ensure_upload_dir() . '/' . basename((string) $document['stored_name']);
    if (is_file($filePath)) @unlink($filePath);
    audit('delete', 'document', $id, (int) $user['id'], ['original_name' => $document['original_name']]);
    json_response(['success' => true, 'message' => 'Document deleted successfully.']);
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    json_response(['success' => false, 'message' => 'Method not allowed.'], 405);
}

$type = clean_text($_POST['document_type'] ?? 'cv', 30);
if (!in_array($type, ['cv', 'certificate', 'recommendation', 'other'], true)) {
    json_response(['success' => false, 'message' => 'Invalid document type.'], 422);
}
if (!isset($_FILES['document']) || $_FILES['document']['error'] !== UPLOAD_ERR_OK) {
    json_response(['success' => false, 'message' => 'A document file is required.'], 422);
}

$file = $_FILES['document'];
if ((int) $file['size'] > 5 * 1024 * 1024) {
    json_response(['success' => false, 'message' => 'Documents must be 5MB or smaller.'], 422);
}
$mime = (new finfo(FILEINFO_MIME_TYPE))->file($file['tmp_name']);
$extension = extension_for_mime($mime);
if ($extension === null) {
    json_response(['success' => false, 'message' => 'Only PDF, Word, JPG, and PNG documents are accepted.'], 422);
}

$storedName = bin2hex(random_bytes(16)) . '.' . $extension;
$relativePath = 'uploads/' . $storedName;
$target = ensure_upload_dir() . '/' . $storedName;
if (!move_uploaded_file($file['tmp_name'], $target)) {
    json_response(['success' => false, 'message' => 'The document could not be stored.'], 500);
}

try {
    $pdo->beginTransaction();
    if ($type === 'cv') {
        $pdo->prepare("UPDATE documents SET is_current = 0 WHERE applicant_id = ? AND document_type = 'cv'")->execute([$applicantId]);
    }
    $statement = $pdo->prepare('INSERT INTO documents (applicant_id, document_type, original_name, stored_name, relative_path, mime_type, file_size) VALUES (?, ?, ?, ?, ?, ?, ?)');
    $statement->execute([$applicantId, $type, basename($file['name']), $storedName, $relativePath, $mime, (int) $file['size']]);
    $id = (int) $pdo->lastInsertId();
    $pdo->commit();
} catch (Throwable $exception) {
    if ($pdo->inTransaction()) $pdo->rollBack();
    @unlink($target);
    throw $exception;
}

audit('create', 'document', $id, (int) $user['id'], ['document_type' => $type]);
json_response(['success' => true, 'id' => $id, 'message' => 'Document uploaded successfully.'], 201);
