<?php
declare(strict_types=1);
require __DIR__ . '/bootstrap.php';

$user = require_auth('admin', 'officer', 'employer', 'applicant');
$pdo = db();
$scope = '';
$params = [];
if ($user['role'] === 'employer') {
    $scope = ' AND e.user_id = ?';
    $params[] = $user['id'];
}

$count = static function (string $sql, array $values = []) use ($pdo): int {
    $statement = $pdo->prepare($sql);
    $statement->execute($values);
    return (int) $statement->fetchColumn();
};

$jobScope = $scope;
$applicationScope = $user['role'] === 'employer' ? ' INNER JOIN jobs j ON j.id = a.job_id INNER JOIN employers e ON e.id = j.employer_id WHERE e.user_id = ?' : '';
$applicationParams = $user['role'] === 'employer' ? [$user['id']] : [];
$jobCount = $user['role'] === 'employer'
    ? $count('SELECT COUNT(*) FROM jobs j INNER JOIN employers e ON e.id = j.employer_id WHERE e.user_id = ?', [$user['id']])
    : $count("SELECT COUNT(*) FROM jobs WHERE status = 'Published'");
$applicantCount = $user['role'] === 'applicant'
    ? 1
    : ($user['role'] === 'employer'
        ? $count('SELECT COUNT(DISTINCT a.applicant_id) FROM applications a INNER JOIN jobs j ON j.id = a.job_id INNER JOIN employers e ON e.id = j.employer_id WHERE e.user_id = ?', [$user['id']])
        : $count('SELECT COUNT(*) FROM applicants'));

$stats = [
    'applicants' => $applicantCount,
    'employers' => $user['role'] === 'employer' ? 1 : $count('SELECT COUNT(*) FROM employers'),
    'jobs' => $jobCount,
    'publishedJobs' => $count("SELECT COUNT(*) FROM jobs j INNER JOIN employers e ON e.id = j.employer_id WHERE j.status = 'Published'" . $jobScope, $params),
    'applications' => $user['role'] === 'applicant'
        ? $count('SELECT COUNT(*) FROM applications a INNER JOIN applicants ap ON ap.id = a.applicant_id WHERE ap.user_id = ?', [$user['id']])
        : $count('SELECT COUNT(*) FROM applications a' . $applicationScope, $applicationParams),
    'shortlisted' => $user['role'] === 'applicant'
        ? $count("SELECT COUNT(*) FROM applications a INNER JOIN applicants ap ON ap.id = a.applicant_id WHERE ap.user_id = ? AND a.status = 'Shortlisted'", [$user['id']])
        : $count("SELECT COUNT(*) FROM applications a" . $applicationScope . ($applicationScope ? ' AND a.status = \'Shortlisted\'' : " WHERE a.status = 'Shortlisted'"), $applicationParams),
    'interviews' => $user['role'] === 'applicant'
        ? $count('SELECT COUNT(*) FROM interviews i INNER JOIN applications a ON a.id = i.application_id INNER JOIN applicants ap ON ap.id = a.applicant_id WHERE ap.user_id = ? AND i.status = \'Scheduled\'', [$user['id']])
        : $count("SELECT COUNT(*) FROM interviews i INNER JOIN applications a ON a.id = i.application_id INNER JOIN jobs j ON j.id = a.job_id INNER JOIN employers e ON e.id = j.employer_id WHERE i.status = 'Scheduled'" . ($user['role'] === 'employer' ? ' AND e.user_id = ?' : ''), $applicationParams),
    'successful' => $user['role'] === 'applicant'
        ? $count("SELECT COUNT(*) FROM applications a INNER JOIN applicants ap ON ap.id = a.applicant_id WHERE ap.user_id = ? AND a.status = 'Selected'", [$user['id']])
        : $count("SELECT COUNT(*) FROM applications a" . $applicationScope . ($applicationScope ? ' AND a.status = \'Selected\'' : " WHERE a.status = 'Selected'"), $applicationParams),
    'expiredJobs' => $count("SELECT COUNT(*) FROM jobs j INNER JOIN employers e ON e.id = j.employer_id WHERE j.deadline < CURRENT_DATE()" . $jobScope, $params),
];

$statusSql = 'SELECT a.status AS name, COUNT(*) AS value FROM applications a';
if ($applicationScope !== '') {
    $statusSql .= $applicationScope;
} else {
    $statusSql .= ' GROUP BY a.status';
}
if ($applicationScope !== '') {
    $statusSql .= ' GROUP BY a.status';
}
$statusStatement = $pdo->prepare($statusSql);
$statusStatement->execute($applicationParams);

$industrySql = "SELECT j.industry AS name, COUNT(*) AS value FROM jobs j INNER JOIN employers e ON e.id = j.employer_id WHERE j.status = 'Published'" . $jobScope . ' GROUP BY j.industry ORDER BY value DESC LIMIT 10';
$industryStatement = $pdo->prepare($industrySql);
$industryStatement->execute($params);

$trendSql = "SELECT DATE_FORMAT(j.created_at, '%Y-%m') AS month, COUNT(DISTINCT j.id) AS postings, COUNT(a.id) AS applications FROM jobs j INNER JOIN employers e ON e.id = j.employer_id LEFT JOIN applications a ON a.job_id = j.id WHERE 1 = 1" . $jobScope . " GROUP BY month ORDER BY month DESC LIMIT 12";
$trendStatement = $pdo->prepare($trendSql);
$trendStatement->execute($params);

json_response([
    'success' => true,
    'stats' => $stats,
    'applicationStatuses' => $statusStatement->fetchAll(),
    'industries' => $industryStatement->fetchAll(),
    'postingTrends' => array_reverse($trendStatement->fetchAll()),
]);
