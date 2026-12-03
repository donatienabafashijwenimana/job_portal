<?php
declare(strict_types=1);
require __DIR__ . '/bootstrap.php';

$method = $_SERVER['REQUEST_METHOD'];
if ($method === 'OPTIONS') {
    exit;
}

function job_row(array $row): array
{
    return [
        'id' => (int) $row['id'],
        'jobNumber' => $row['job_number'],
        'employerId' => (int) $row['employer_id'],
        'employerUserId' => isset($row['employer_user_id']) ? (int) $row['employer_user_id'] : null,
        'categoryId' => $row['category_id'] === null ? null : (int) $row['category_id'],
        'title' => $row['title'],
        'company' => $row['company_name'],
        'location' => $row['location'],
        'salaryMin' => (float) $row['salary_min'],
        'salaryMax' => (float) $row['salary_max'],
        'currency' => $row['currency'],
        'type' => $row['employment_type'],
        'industry' => $row['industry'],
        'experienceLevel' => $row['experience_level'],
        'positions' => (int) $row['positions'],
        'opensAt' => $row['opens_at'],
        'deadline' => $row['deadline'],
        'posted' => $row['published_at'] ? substr($row['published_at'], 0, 10) : substr($row['created_at'], 0, 10),
        'status' => $row['status'],
        'description' => $row['description'],
        'responsibilities' => decode_json_array($row['responsibilities']),
        'requirements' => decode_json_array($row['requirements']),
        'benefits' => decode_json_array($row['benefits']),
        'applicationProcess' => $row['application_process'] ?? '',
        'companyDetails' => $row['company_description'] ?? '',
        'companyLogo' => $row['logo_path'] ?? null,
    ];
}

function job_input(array $data, bool $isUpdate = false): array
{
    $title = required_text($data, 'title', 190);
    $company = required_text($data, 'company', 190);
    $location = required_text($data, 'location', 190);
    $industry = required_text($data, 'industry', 120);
    $type = required_text($data, 'type', 30);
    $description = required_text($data, 'description', 10000);
    $salaryMin = filter_var($data['salaryMin'] ?? null, FILTER_VALIDATE_FLOAT);
    $salaryMax = filter_var($data['salaryMax'] ?? null, FILTER_VALIDATE_FLOAT);
    $deadline = clean_text($data['deadline'] ?? '', 10);
    $opensAt = clean_text($data['opensAt'] ?? date('Y-m-d'), 10);

    if (!in_array($type, ['Full-time', 'Part-time', 'Contract', 'Internship', 'Temporary', 'Remote'], true)) {
        json_response(['success' => false, 'message' => 'Invalid employment type.'], 422);
    }
    if ($salaryMin === false || $salaryMax === false || $salaryMin <= 0 || $salaryMax <= $salaryMin) {
        json_response(['success' => false, 'message' => 'Salary range is invalid.'], 422);
    }
    $openDate = DateTimeImmutable::createFromFormat('!Y-m-d', $opensAt);
    $closeDate = DateTimeImmutable::createFromFormat('!Y-m-d', $deadline);
    $today = new DateTimeImmutable('today');
    if (!$openDate || !$closeDate || $closeDate <= $openDate || (!$isUpdate && $closeDate < $today)) {
        json_response(['success' => false, 'message' => 'Application dates are invalid.'], 422);
    }

    return [
        'title' => $title,
        'company' => $company,
        'location' => $location,
        'industry' => $industry,
               'type' => $type,
        'description' => $description,
        'salaryMin' => (float) $salaryMin,
        'salaryMax' => (float) $salaryMax,
        'deadline' => $deadline,
        'opensAt' => $opensAt,
        'responsibilities' => json_array_value($data['responsibilities'] ?? []),
        'requirements' => json_array_value($data['requirements'] ?? []),
        'benefits' => json_array_value($data['benefits'] ?? []),
        'applicationProcess' => clean_text($data['applicationProcess'] ?? '', 10000),
        'positions' => max(1, (int) ($data['positions'] ?? 1)),
        'categoryId' => !empty($data['categoryId']) ? (int) $data['categoryId'] : null,
    ];
}

if ($method === 'GET') {
    $user = current_user();
    $params = [];
    $where = ["j.status = 'Published'", 'j.opens_at <= CURRENT_DATE()', 'j.deadline >= CURRENT_DATE()'];
    if ($user !== null && $user['role'] === 'applicant') {
        $where[] = 'NOT EXISTS (SELECT 1 FROM applications applicant_application INNER JOIN applicants applicant_profile ON applicant_profile.id = applicant_application.applicant_id WHERE applicant_application.job_id = j.id AND applicant_profile.user_id = ?)';
        $params[] = $user['id'];
    } elseif ($user !== null && in_array($user['role'], ['employer', 'admin', 'officer'], true)) {
        if ($user['role'] === 'employer') {
            $where = ["(j.status = 'Published' AND j.opens_at <= CURRENT_DATE() AND j.deadline >= CURRENT_DATE()) OR e.user_id = ?"];
            $params[] = $user['id'];
        } else {
            $where = ['1 = 1'];
        }
    }
    $search = clean_text($_GET['search'] ?? '', 190);
    if ($search !== '') {
        $where[] = '(j.title LIKE ? OR j.company_name LIKE ? OR j.location LIKE ? OR j.industry LIKE ? OR j.description LIKE ?)';
        for ($i = 0; $i < 5; $i++) {
            $params[] = '%' . $search . '%';
        }
    }
    if (($industry = clean_text($_GET['industry'] ?? '', 120)) !== '') {
        $where[] = 'j.industry = ?';
        $params[] = $industry;
    }
    if (($type = clean_text($_GET['type'] ?? '', 30)) !== '') {
        $where[] = 'j.employment_type = ?';
        $params[] = $type;
    }
    $sql = 'SELECT j.*, e.user_id AS employer_user_id, e.description AS company_description, e.logo_path FROM jobs j INNER JOIN employers e ON e.id = j.employer_id WHERE ' . implode(' AND ', $where) . ' ORDER BY j.published_at DESC, j.created_at DESC';
    $statement = db()->prepare($sql);
    $statement->execute($params);
    json_response(['success' => true, 'jobs' => array_map('job_row', $statement->fetchAll())]);
}

$user = require_auth('employer', 'admin', 'officer');
$pdo = db();

if ($method === 'POST') {
    if ($user['role'] !== 'employer') {
        json_response(['success' => false, 'message' => 'Administrators can delete jobs but cannot create or edit jobs.'], 403);
    }
    $payload = request_json();
    $input = job_input($payload);
    $employerId = null;
    if ($user['role'] === 'employer') {
        $statement = $pdo->prepare('SELECT id FROM employers WHERE user_id = ? AND status = \'active\'');
        $statement->execute([$user['id']]);
        $employerId = $statement->fetchColumn();
        if (!$employerId) {
            json_response(['success' => false, 'message' => 'Complete and activate the employer profile first.'], 422);
        }
    } else {
        $employerId = filter_var($payload['employerId'] ?? null, FILTER_VALIDATE_INT);
    }
    if (!$employerId) {
        json_response(['success' => false, 'message' => 'Employer is required.'], 422);
    }
    $jobNumber = 'JOB-' . strtoupper(bin2hex(random_bytes(4)));
    $statement = $pdo->prepare('INSERT INTO jobs (employer_id, category_id, job_number, title, company_name, location, description, responsibilities, requirements, benefits, application_process, employment_type, industry, salary_min, salary_max, positions, opens_at, deadline, status, published_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, \'Published\', CURRENT_TIMESTAMP)');
    $statement->execute([$employerId, $input['categoryId'], $jobNumber, $input['title'], $input['company'], $input['location'], $input['description'], $input['responsibilities'], $input['requirements'], $input['benefits'], $input['applicationProcess'], $input['type'], $input['industry'], $input['salaryMin'], $input['salaryMax'], $input['positions'], $input['opensAt'], $input['deadline']]);
    $id = (int) $pdo->lastInsertId();
    audit('create', 'job', $id, (int) $user['id'], ['status' => 'Published']);
    json_response(['success' => true, 'id' => $id], 201);
}

$id = parse_id();
$ownership = $user['role'] === 'employer' ? ' AND e.user_id = ?' : '';
$ownershipParams = $user['role'] === 'employer' ? [$user['id']] : [];
$lookup = $pdo->prepare('SELECT j.*, e.user_id AS employer_user_id, e.description AS company_description, e.logo_path FROM jobs j INNER JOIN employers e ON e.id = j.employer_id WHERE j.id = ?' . $ownership);
$lookup->execute(array_merge([$id], $ownershipParams));
$existing = $lookup->fetch();
if (!$existing) {
    json_response(['success' => false, 'message' => 'Job not found or outside your account.'], 404);
}

if ($method === 'DELETE') {
    $pdo->prepare('DELETE FROM jobs WHERE id = ?')->execute([$id]);
    audit('delete', 'job', $id, (int) $user['id']);
    json_response(['success' => true]);
}

if (!in_array($method, ['PUT', 'PATCH'], true)) {
    json_response(['success' => false, 'message' => 'Method not allowed.'], 405);
}
if ($user['role'] !== 'employer') {
    json_response(['success' => false, 'message' => 'Administrators can delete jobs but cannot create or edit jobs.'], 403);
}
$input = job_input(request_json(), true);
$statement = $pdo->prepare('UPDATE jobs SET category_id = ?, title = ?, company_name = ?, location = ?, description = ?, responsibilities = ?, requirements = ?, benefits = ?, application_process = ?, employment_type = ?, industry = ?, salary_min = ?, salary_max = ?, positions = ?, opens_at = ?, deadline = ? WHERE id = ?');
$statement->execute([$input['categoryId'], $input['title'], $input['company'], $input['location'], $input['description'], $input['responsibilities'], $input['requirements'], $input['benefits'], $input['applicationProcess'], $input['type'], $input['industry'], $input['salaryMin'], $input['salaryMax'], $input['positions'], $input['opensAt'], $input['deadline'], $id]);
audit('update', 'job', $id, (int) $user['id']);
json_response(['success' => true]);
