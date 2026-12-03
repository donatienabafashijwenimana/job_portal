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
    $statement = $pdo->prepare("SELECT j.*, s.salary_min AS saved_salary_min, s.salary_max AS saved_salary_max, s.currency AS saved_currency, s.salary_frequency AS saved_salary_frequency FROM saved_jobs s INNER JOIN jobs j ON j.id = s.job_id WHERE s.applicant_id = ? AND j.status = 'Published' AND j.opens_at <= CURRENT_DATE() AND j.deadline >= CURRENT_DATE() ORDER BY s.saved_at DESC");
    $statement->execute([$applicantId]);
    $jobs = array_map(static function (array $job): array {
        $job['salaryMin'] = (float) ($job['saved_salary_min'] ?? $job['salary_min']);
        $job['salaryMax'] = (float) ($job['saved_salary_max'] ?? $job['salary_max']);
        $job['currency'] = $job['saved_currency'] ?? $job['currency'];
        $job['salaryFrequency'] = $job['saved_salary_frequency'] ?? $job['salary_frequency'];
        return $job;
    }, $statement->fetchAll());
    json_response(['success' => true, 'jobs' => $jobs]);
}
$jobId = filter_var((request_json())['job_id'] ?? null, FILTER_VALIDATE_INT);
if (!$jobId) {
    json_response(['success' => false, 'message' => 'A valid job is required.'], 422);
}
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $job = $pdo->prepare("SELECT salary_min, salary_max, currency, salary_frequency FROM jobs WHERE id = ? AND status = 'Published' AND opens_at <= CURRENT_DATE() AND deadline >= CURRENT_DATE()");
    $job->execute([$jobId]);
    $jobData = $job->fetch();
    if (!$jobData) {
        json_response(['success' => false, 'message' => 'Job not found or unavailable.'], 404);
    }
    $pdo->prepare('INSERT INTO saved_jobs (applicant_id, job_id, salary_min, salary_max, currency, salary_frequency) VALUES (?, ?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE salary_min = VALUES(salary_min), salary_max = VALUES(salary_max), currency = VALUES(currency), salary_frequency = VALUES(salary_frequency)')
        ->execute([$applicantId, $jobId, $jobData['salary_min'], $jobData['salary_max'], $jobData['currency'], $jobData['salary_frequency']]);
    json_response(['success' => true], 201);
}
if ($_SERVER['REQUEST_METHOD'] === 'DELETE') {
    $pdo->prepare('DELETE FROM saved_jobs WHERE applicant_id = ? AND job_id = ?')->execute([$applicantId, $jobId]);
    json_response(['success' => true]);
}
json_response(['success' => false, 'message' => 'Method not allowed.'], 405);
