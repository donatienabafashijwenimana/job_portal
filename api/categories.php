<?php
declare(strict_types=1);
require __DIR__ . '/bootstrap.php';

$method = $_SERVER['REQUEST_METHOD'];
if ($method === 'GET') {
    $statement = db()->query('SELECT id, name, description, industry, is_active AS isActive FROM categories WHERE is_active = 1 ORDER BY name');
    json_response(['success' => true, 'categories' => $statement->fetchAll()]);
}
$user = require_auth('admin', 'officer');
if ($method === 'POST') {
    $data = request_json();
    $name = required_text($data, 'name', 120);
    $industry = required_text($data, 'industry', 120);
    try {
        $statement = db()->prepare('INSERT INTO categories (name, description, industry, created_by) VALUES (?, ?, ?, ?)');
        $statement->execute([$name, clean_text($data['description'] ?? '', 10000) ?: null, $industry, $user['id']]);
    } catch (PDOException $exception) {
        if (isset($exception->errorInfo[1]) && (int) $exception->errorInfo[1] === 1062) {
            json_response(['success' => false, 'message' => 'Category name already exists.'], 409);
        }
        throw $exception;
    }
    $id = (int) db()->lastInsertId();
    audit('create', 'category', $id, (int) $user['id']);
    json_response(['success' => true, 'id' => $id], 201);
}
json_response(['success' => false, 'message' => 'Method not allowed.'], 405);
