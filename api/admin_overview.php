<?php
declare(strict_types=1);
require __DIR__ . '/bootstrap.php';

require_auth('admin', 'officer');
$pdo = db();

$count = static function (string $sql) use ($pdo): int {
    return (int) $pdo->query($sql)->fetchColumn();
};

$recent = $pdo->query("SELECT l.id, l.action, l.entity_type, l.entity_id, l.metadata, l.ip_address, l.created_at, u.full_name AS actor_name, u.email AS actor_email FROM audit_logs l LEFT JOIN users u ON u.id = l.user_id ORDER BY l.created_at DESC, l.id DESC LIMIT 8")->fetchAll();
$recent = array_map(static function (array $row): array {
    $row['id'] = (int) $row['id'];
    $row['entityId'] = $row['entity_id'] === null ? null : (int) $row['entity_id'];
    $row['metadata'] = $row['metadata'] ? (json_decode((string) $row['metadata'], true) ?: []) : [];
    $row['actorName'] = $row['actor_name'] ?: 'System';
    unset($row['entity_id'], $row['actor_name']);
    return $row;
}, $recent);

json_response([
    'success' => true,
    'stats' => [
        'users' => $count('SELECT COUNT(*) FROM users'),
        'activeUsers' => $count("SELECT COUNT(*) FROM users WHERE status = 'active'"),
        'suspendedUsers' => $count("SELECT COUNT(*) FROM users WHERE status = 'suspended'"),
        'applicants' => $count('SELECT COUNT(*) FROM applicants'),
        'employers' => $count('SELECT COUNT(*) FROM employers'),
        'pendingEmployers' => $count("SELECT COUNT(*) FROM employers WHERE verification_status = 'pending'"),
        'publishedJobs' => $count("SELECT COUNT(*) FROM jobs WHERE status = 'Published' AND opens_at <= CURRENT_DATE() AND deadline >= CURRENT_DATE()"),
        'applications' => $count('SELECT COUNT(*) FROM applications'),
        'auditToday' => $count('SELECT COUNT(*) FROM audit_logs WHERE created_at >= CURRENT_DATE()'),
    ],
    'recentActivity' => $recent,
]);
