<?php
declare(strict_types=1);
require __DIR__ . '/bootstrap.php';

$user = require_auth();
$pdo = db();
if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    $statement = $pdo->prepare('SELECT id, title, message, notification_type AS type, is_read AS isRead, created_at AS createdAt FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 100');
    $statement->execute([$user['id']]);
    json_response(['success' => true, 'notifications' => $statement->fetchAll()]);
}
if ($_SERVER['REQUEST_METHOD'] === 'PATCH') {
    $id = parse_id();
    $statement = $pdo->prepare('UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?');
    $statement->execute([$id, $user['id']]);
    json_response(['success' => true]);
}
json_response(['success' => false, 'message' => 'Method not allowed.'], 405);
