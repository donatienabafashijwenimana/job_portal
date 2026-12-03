<?php
declare(strict_types=1);
require __DIR__ . '/bootstrap.php';

$user = require_auth();
require_method('POST');
$data = request_json();

$currentPassword = (string) ($data['current_password'] ?? '');
$newPassword = (string) ($data['new_password'] ?? '');
$confirmation = (string) ($data['confirm_password'] ?? '');

if ($currentPassword === '' || $newPassword === '' || $confirmation === '') {
    json_response(['success' => false, 'message' => 'Current password, new password, and confirmation are required.'], 422);
}

$statement = db()->prepare('SELECT password_hash FROM users WHERE id = ?');
$statement->execute([$user['id']]);
$passwordHash = (string) $statement->fetchColumn();
if ($passwordHash === '' || !password_verify($currentPassword, $passwordHash)) {
    json_response(['success' => false, 'message' => 'Current password is incorrect.'], 422);
}
if (strlen($newPassword) < 8 || !preg_match('/[A-Za-z]/', $newPassword) || !preg_match('/\d/', $newPassword)) {
    json_response(['success' => false, 'message' => 'New password must be at least 8 characters and contain a letter and a number.'], 422);
}
if ($newPassword !== $confirmation) {
    json_response(['success' => false, 'message' => 'New passwords do not match.'], 422);
}
if (password_verify($newPassword, $passwordHash)) {
    json_response(['success' => false, 'message' => 'New password must be different from the current password.'], 422);
}

$update = db()->prepare('UPDATE users SET password_hash = ? WHERE id = ?');
$update->execute([password_hash($newPassword, PASSWORD_DEFAULT), $user['id']]);
audit('change_password', 'user', (int) $user['id'], (int) $user['id']);
json_response(['success' => true, 'message' => 'Password changed successfully.']);
