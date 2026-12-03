<?php
declare(strict_types=1);
require __DIR__ . '/bootstrap.php';

$user = require_auth();
$pdo = db();

function profile_payload(array $user): array
{
    $statement = db()->prepare('SELECT u.id, u.role, u.email, u.full_name, u.phone, u.status, a.id AS applicant_id, a.applicant_number, a.address, a.bio, a.preferred_industry, a.desired_position, a.expected_salary_min, a.expected_salary_max, (SELECT JSON_ARRAYAGG(s.skill_name) FROM applicant_skills s WHERE s.applicant_id = a.id) AS skills, e.employer_number, e.company_name, e.registration_number, e.address AS company_address, e.website, e.description AS company_description, e.industry, e.company_size, e.verification_status FROM users u LEFT JOIN applicants a ON a.user_id = u.id LEFT JOIN employers e ON e.user_id = u.id WHERE u.id = ?');
    $statement->execute([$user['id']]);
    $row = $statement->fetch();
    if (!$row) {
        json_response(['success' => false, 'message' => 'Profile not found.'], 404);
    }
    $row['id'] = (int) $row['id'];
    $row['skills'] = decode_json_array($row['skills'] ?? '[]');
    if ($user['role'] === 'applicant') {
        $education = db()->prepare('SELECT id, qualification, institution, field_of_study AS fieldOfStudy, graduation_date AS graduationDate FROM applicant_education WHERE applicant_id = (SELECT id FROM applicants WHERE user_id = ?) ORDER BY graduation_date DESC, id DESC');
        $education->execute([$user['id']]);
        $row['education'] = array_map(static function (array $item): array {
            $item['id'] = (int) $item['id'];
            return $item;
        }, $education->fetchAll());

        $experience = db()->prepare('SELECT id, employer_name AS employerName, job_title AS jobTitle, start_date AS startDate, end_date AS endDate, description FROM applicant_experience WHERE applicant_id = (SELECT id FROM applicants WHERE user_id = ?) ORDER BY start_date DESC, id DESC');
        $experience->execute([$user['id']]);
        $row['experience'] = array_map(static function (array $item): array {
            $item['id'] = (int) $item['id'];
            return $item;
        }, $experience->fetchAll());

        $documents = db()->prepare('SELECT id, document_type AS documentType, original_name AS originalName, mime_type AS mimeType, file_size AS fileSize, is_current AS isCurrent, uploaded_at AS uploadedAt FROM documents WHERE applicant_id = ? ORDER BY uploaded_at DESC');
        $documents->execute([(int) $row['applicant_id']]);
        $row['documents'] = array_map(static function (array $item): array {
            $item['id'] = (int) $item['id'];
            $item['fileSize'] = (int) $item['fileSize'];
            $item['isCurrent'] = (bool) $item['isCurrent'];
            $item['url'] = '/api/document.php?id=' . $item['id'];
            return $item;
        }, $documents->fetchAll());
        $row['completion'] = applicant_completion(db(), (int) $user['id']);
    } else {
        $row['education'] = [];
        $row['experience'] = [];
        $row['documents'] = [];
        $row['completion'] = ['complete' => true, 'missing' => [], 'counts' => []];
    }
    return $row;
}

if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    json_response(['success' => true, 'profile' => profile_payload($user)]);
}
if (!in_array($_SERVER['REQUEST_METHOD'], ['PUT', 'PATCH'], true)) {
    json_response(['success' => false, 'message' => 'Method not allowed.'], 405);
}

$data = request_json();
$name = required_text($data, 'name', 160);
$email = valid_email(required_text($data, 'email', 190));
$phone = required_text($data, 'phone', 40);
$pdo->beginTransaction();
try {
    $pdo->prepare('UPDATE users SET full_name = ?, email = ?, phone = ? WHERE id = ?')->execute([$name, $email, $phone, $user['id']]);
    if ($user['role'] === 'applicant') {
        $statement = $pdo->prepare('UPDATE applicants SET address = ?, bio = ?, preferred_industry = ?, desired_position = ? WHERE user_id = ?');
        $statement->execute([
            clean_text($data['location'] ?? $data['address'] ?? '', 255) ?: null,
            clean_text($data['bio'] ?? '', 10000) ?: null,
            clean_text($data['preferred_industry'] ?? '', 120) ?: null,
            clean_text($data['desired_position'] ?? '', 160) ?: null,
            $user['id'],
        ]);
        if (array_key_exists('skills', $data)) {
            $applicant = $pdo->prepare('SELECT id FROM applicants WHERE user_id = ?');
            $applicant->execute([$user['id']]);
            $applicantId = (int) $applicant->fetchColumn();
            $pdo->prepare('DELETE FROM applicant_skills WHERE applicant_id = ?')->execute([$applicantId]);
            $skills = is_array($data['skills']) ? $data['skills'] : preg_split('/,/', (string) $data['skills']);
            $skillInsert = $pdo->prepare('INSERT IGNORE INTO applicant_skills (applicant_id, skill_name) VALUES (?, ?)');
            foreach ($skills ?: [] as $skill) {
                $skill = clean_text($skill, 120);
                if ($skill !== '') {
                    $skillInsert->execute([$applicantId, $skill]);
                }
            }
        }
        if (array_key_exists('education', $data)) {
            $applicant = $pdo->prepare('SELECT id FROM applicants WHERE user_id = ?');
            $applicant->execute([$user['id']]);
            $applicantId = (int) $applicant->fetchColumn();
            $pdo->prepare('DELETE FROM applicant_education WHERE applicant_id = ?')->execute([$applicantId]);
            $educationInsert = $pdo->prepare('INSERT INTO applicant_education (applicant_id, qualification, institution, field_of_study, graduation_date) VALUES (?, ?, ?, ?, ?)');
            foreach (is_array($data['education']) ? $data['education'] : [] as $item) {
                $qualification = clean_text($item['qualification'] ?? '', 160);
                $institution = clean_text($item['institution'] ?? '', 190);
                if ($qualification === '' || $institution === '') continue;
                $educationInsert->execute([$applicantId, $qualification, $institution, clean_text($item['fieldOfStudy'] ?? $item['field_of_study'] ?? '', 160) ?: null, clean_text($item['graduationDate'] ?? $item['graduation_date'] ?? '', 10) ?: null]);
            }
        }
        if (array_key_exists('experience', $data)) {
            $applicant = $pdo->prepare('SELECT id FROM applicants WHERE user_id = ?');
            $applicant->execute([$user['id']]);
            $applicantId = (int) $applicant->fetchColumn();
            $pdo->prepare('DELETE FROM applicant_experience WHERE applicant_id = ?')->execute([$applicantId]);
            $experienceInsert = $pdo->prepare('INSERT INTO applicant_experience (applicant_id, employer_name, job_title, start_date, end_date, description) VALUES (?, ?, ?, ?, ?, ?)');
            foreach (is_array($data['experience']) ? $data['experience'] : [] as $item) {
                $employerName = clean_text($item['employerName'] ?? $item['employer_name'] ?? '', 190);
                $jobTitle = clean_text($item['jobTitle'] ?? $item['job_title'] ?? '', 160);
                if ($employerName === '' || $jobTitle === '') continue;
                $experienceInsert->execute([$applicantId, $employerName, $jobTitle, clean_text($item['startDate'] ?? $item['start_date'] ?? '', 10) ?: null, clean_text($item['endDate'] ?? $item['end_date'] ?? '', 10) ?: null, clean_text($item['description'] ?? '', 10000) ?: null]);
            }
        }
    } elseif ($user['role'] === 'employer') {
        $pdo->prepare('UPDATE employers SET company_name = ?, email = ?, phone = ?, address = ?, website = ?, description = ?, industry = ?, company_size = ? WHERE user_id = ?')
            ->execute([
                required_text($data, 'company_name', 190),
                $email,
                $phone,
                required_text($data, 'address', 255),
                clean_text($data['website'] ?? '', 255) ?: null,
                clean_text($data['company_description'] ?? '', 10000) ?: null,
                required_text($data, 'industry', 120),
                clean_text($data['company_size'] ?? '', 60) ?: null,
                $user['id'],
            ]);
    }
    $pdo->commit();
} catch (Throwable $exception) {
    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }
    if ($exception instanceof PDOException && isset($exception->errorInfo[1]) && (int) $exception->errorInfo[1] === 1062) {
        json_response(['success' => false, 'message' => 'That email address is already in use.'], 409);
    }
    throw $exception;
}

$updated = profile_payload(array_merge($user, ['email' => $email, 'full_name' => $name, 'phone' => $phone]));
$_SESSION['user'] = array_intersect_key($updated, array_flip(['id', 'role', 'email', 'full_name', 'phone', 'status']));
audit('update', 'profile', (int) $user['id'], (int) $user['id']);
json_response(['success' => true, 'profile' => $updated, 'user' => $_SESSION['user']]);
