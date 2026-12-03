<?php
declare(strict_types=1);
require __DIR__ . '/bootstrap.php';

$user = require_auth('admin', 'officer');
$pdo = db();

if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    $where = ['1 = 1'];
    $params = [];
    $search = clean_text($_GET['search'] ?? '', 190);
    $role = clean_text($_GET['role'] ?? '', 20);
    $status = clean_text($_GET['status'] ?? '', 20);
    if ($search !== '') {
        $where[] = '(u.full_name LIKE ? OR u.email LIKE ? OR e.company_name LIKE ? OR ap.applicant_number LIKE ? OR e.employer_number LIKE ?)';
        $params[] = '%' . $search . '%';
        $params[] = '%' . $search . '%';
        $params[] = '%' . $search . '%';
        $params[] = '%' . $search . '%';
        $params[] = '%' . $search . '%';
    }
    if (in_array($role, ['admin', 'officer', 'employer', 'applicant'], true)) {
        $where[] = 'u.role = ?';
        $params[] = $role;
    }
    if (in_array($status, ['active', 'suspended', 'deactivated'], true)) {
        $where[] = 'u.status = ?';
        $params[] = $status;
    }
    $statement = $pdo->prepare('SELECT u.id, u.role, u.email, u.full_name, u.phone, u.status, u.last_login_at, u.created_at,
        ap.applicant_number, ap.preferred_industry, ap.desired_position,
        e.employer_number, e.company_name, e.industry, e.verification_status,
        (SELECT COUNT(*) FROM applications a WHERE a.applicant_id = ap.id) AS application_count,
        (SELECT COUNT(*) FROM jobs j WHERE j.employer_id = e.id) AS job_count
        FROM users u
        LEFT JOIN employers e ON e.user_id = u.id
        LEFT JOIN applicants ap ON ap.user_id = u.id
        WHERE ' . implode(' AND ', $where) . ' ORDER BY u.created_at DESC');
    $statement->execute($params);
    $users = array_map(static function (array $row): array {
        $row['id'] = (int) $row['id'];
        $row['applicationCount'] = (int) $row['application_count'];
        $row['jobCount'] = (int) $row['job_count'];
        unset($row['application_count']);
        unset($row['job_count']);
        return $row;
    }, $statement->fetchAll());
    json_response(['success' => true, 'users' => $users]);
}

if ($_SERVER['REQUEST_METHOD'] === 'DELETE') {
    if ($user['role'] !== 'admin') {
        json_response(['success' => false, 'message' => 'Only administrators can delete applicant or employer accounts.'], 403);
    }
    $id = parse_id();
    $target = $pdo->prepare('SELECT id, role, email, full_name FROM users WHERE id = ?');
    $target->execute([$id]);
    $targetUser = $target->fetch();
    if (!$targetUser) {
        json_response(['success' => false, 'message' => 'User not found.'], 404);
    }
    if (!in_array($targetUser['role'], ['applicant', 'employer'], true)) {
        json_response(['success' => false, 'message' => 'Only applicant and employer accounts can be deleted.'], 422);
    }
    $pdo->prepare('UPDATE interviews SET scheduled_by = ? WHERE scheduled_by = ?')->execute([$user['id'], $id]);
    $pdo->prepare('DELETE FROM users WHERE id = ?')->execute([$id]);
    audit('delete', 'user', $id, (int) $user['id'], ['role' => $targetUser['role'], 'email' => $targetUser['email']]);
    json_response(['success' => true, 'message' => 'User deleted successfully.']);
}

if (in_array($_SERVER['REQUEST_METHOD'], ['PATCH', 'PUT'], true)) {
    json_response(['success' => false, 'message' => 'Administrators can delete applicant or employer accounts but cannot edit them.'], 403);
}

json_response(['success' => false, 'message' => 'Method not allowed.'], 405);
