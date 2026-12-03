<?php
declare(strict_types=1);
require __DIR__ . '/bootstrap.php';

require_auth('admin', 'officer');
$pdo = db();
$page = max(1, (int) ($_GET['page'] ?? 1));
$limit = min(50, max(5, (int) ($_GET['limit'] ?? 20)));
$offset = ($page - 1) * $limit;
$where = ['1 = 1'];
$params = [];
$search = clean_text($_GET['search'] ?? '', 120);
$action = clean_text($_GET['action'] ?? '', 100);
$entity = clean_text($_GET['entity'] ?? '', 80);
if ($search !== '') {
    $where[] = '(u.full_name LIKE ? OR u.email LIKE ? OR l.action LIKE ? OR l.entity_type LIKE ? OR CAST(l.entity_id AS CHAR) LIKE ?)';
    for ($i = 0; $i < 5; $i++) $params[] = '%' . $search . '%';
}
if ($action !== '') {
    $where[] = 'l.action = ?';
    $params[] = $action;
}
if ($entity !== '') {
    $where[] = 'l.entity_type = ?';
    $params[] = $entity;
}
$from = ' FROM audit_logs l LEFT JOIN users u ON u.id = l.user_id WHERE ' . implode(' AND ', $where);
$countStatement = $pdo->prepare('SELECT COUNT(*)' . $from);
$countStatement->execute($params);
$total = (int) $countStatement->fetchColumn();
$statement = $pdo->prepare('SELECT l.id, l.action, l.entity_type, l.entity_id, l.metadata, l.ip_address, l.created_at, u.full_name AS actor_name, u.email AS actor_email' . $from . ' ORDER BY l.created_at DESC, l.id DESC LIMIT ' . $limit . ' OFFSET ' . $offset);
$statement->execute($params);
$logs = array_map(static function (array $row): array {
    $row['id'] = (int) $row['id'];
    $row['entityId'] = $row['entity_id'] === null ? null : (int) $row['entity_id'];
    $row['metadata'] = $row['metadata'] ? (json_decode((string) $row['metadata'], true) ?: []) : [];
    $row['actorName'] = $row['actor_name'] ?: 'System';
    unset($row['entity_id'], $row['actor_name']);
    return $row;
}, $statement->fetchAll());

json_response([
    'success' => true,
    'logs' => $logs,
    'pagination' => ['page' => $page, 'limit' => $limit, 'total' => $total, 'pages' => max(1, (int) ceil($total / $limit))],
]);
