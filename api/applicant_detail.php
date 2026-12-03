<?php
declare(strict_types=1);
require __DIR__ . '/bootstrap.php';

$user = require_auth('employer', 'admin', 'officer');
$id = parse_id();
$ownership = $user['role'] === 'employer' ? ' AND e.user_id = ?' : '';
$params = [$id];
if ($ownership !== '') $params[] = $user['id'];

$statement = db()->prepare('SELECT a.id AS application_id, a.reference_number, a.cover_letter, a.additional_information, a.status, a.rejection_reason, a.reviewer_comments, a.submitted_at, j.id AS job_id, j.title AS job_title, ap.id AS applicant_id, ap.applicant_number, ap.address, ap.bio, ap.preferred_industry, ap.desired_position, ap.expected_salary_min, ap.expected_salary_max, u.id AS user_id, u.full_name, u.email, u.phone, u.status AS account_status, e.company_name FROM applications a INNER JOIN jobs j ON j.id = a.job_id INNER JOIN employers e ON e.id = j.employer_id INNER JOIN applicants ap ON ap.id = a.applicant_id INNER JOIN users u ON u.id = ap.user_id WHERE a.id = ?' . $ownership);
$statement->execute($params);
$row = $statement->fetch();
if (!$row) {
    json_response(['success' => false, 'message' => 'Application not found or outside your account.'], 404);
}

$pdo = db();
$skills = $pdo->prepare('SELECT skill_name FROM applicant_skills WHERE applicant_id = ? ORDER BY skill_name');
$skills->execute([(int) $row['applicant_id']]);
$education = $pdo->prepare('SELECT id, qualification, institution, field_of_study AS fieldOfStudy, graduation_date AS graduationDate FROM applicant_education WHERE applicant_id = ? ORDER BY graduation_date DESC, id DESC');
$education->execute([(int) $row['applicant_id']]);
$experience = $pdo->prepare('SELECT id, employer_name AS employerName, job_title AS jobTitle, start_date AS startDate, end_date AS endDate, description FROM applicant_experience WHERE applicant_id = ? ORDER BY start_date DESC, id DESC');
$experience->execute([(int) $row['applicant_id']]);
$documents = $pdo->prepare('SELECT id, document_type AS documentType, original_name AS originalName, mime_type AS mimeType, file_size AS fileSize, is_current AS isCurrent, uploaded_at AS uploadedAt FROM documents WHERE applicant_id = ? ORDER BY uploaded_at DESC');
$documents->execute([(int) $row['applicant_id']]);
$interviews = $pdo->prepare('SELECT id, interview_type AS interviewType, scheduled_at AS scheduledAt, location_or_link AS locationOrLink, interviewer, instructions, outcome, status, created_at AS createdAt, updated_at AS updatedAt FROM interviews WHERE application_id = ? ORDER BY scheduled_at DESC, id DESC');
$interviews->execute([(int) $row['application_id']]);

$toInt = static fn (mixed $value): ?int => $value === null ? null : (int) $value;
$documents = array_map(static function (array $document): array {
    $document['id'] = (int) $document['id'];
    $document['fileSize'] = (int) $document['fileSize'];
    $document['isCurrent'] = (bool) $document['isCurrent'];
    $document['url'] = '/api/document.php?id=' . $document['id'];
    return $document;
}, $documents->fetchAll());
$interviews = array_map(static function (array $interview): array {
    $interview['id'] = (int) $interview['id'];
    return $interview;
}, $interviews->fetchAll());

json_response([
    'success' => true,
    'application' => [
        'id' => (int) $row['application_id'],
        'referenceNumber' => $row['reference_number'],
        'jobId' => (int) $row['job_id'],
        'jobTitle' => $row['job_title'],
        'status' => $row['status'],
        'coverLetter' => $row['cover_letter'],
        'additionalInformation' => $row['additional_information'],
        'rejectionReason' => $row['rejection_reason'],
        'reviewerComments' => $row['reviewer_comments'],
        'submittedAt' => $row['submitted_at'],
    ],
    'applicant' => [
        'id' => (int) $row['applicant_id'],
        'userId' => (int) $row['user_id'],
        'applicantNumber' => $row['applicant_number'],
        'fullName' => $row['full_name'],
        'email' => $row['email'],
        'phone' => $row['phone'],
        'accountStatus' => $row['account_status'],
        'address' => $row['address'],
        'bio' => $row['bio'],
        'preferredIndustry' => $row['preferred_industry'],
        'desiredPosition' => $row['desired_position'],
        'expectedSalaryMin' => $toInt($row['expected_salary_min']),
        'expectedSalaryMax' => $toInt($row['expected_salary_max']),
        'skills' => $skills->fetchAll(PDO::FETCH_COLUMN),
        'education' => $education->fetchAll(),
        'experience' => $experience->fetchAll(),
        'documents' => $documents,
        'interviews' => $interviews,
    ],
]);
