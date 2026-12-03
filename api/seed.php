<?php
declare(strict_types=1);

require __DIR__ . '/bootstrap.php';

if (PHP_SAPI !== 'cli') {
    http_response_code(403);
    exit("CLI only\n");
}

$cfg = config();
$serverDsn = sprintf('mysql:host=%s;port=%s;charset=utf8mb4', $cfg['db_host'], $cfg['db_port']);
$server = new PDO($serverDsn, $cfg['db_user'], $cfg['db_password'], [
    PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
    PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
]);
$server->exec('CREATE DATABASE IF NOT EXISTS `' . str_replace('`', '``', $cfg['db_name']) . '` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci');

$pdo = db();
$statements = preg_split('/;\s*(?:\r?\n|$)/', file_get_contents(__DIR__ . '/schema.sql') ?: '') ?: [];
foreach ($statements as $statement) {
    $statement = trim($statement);
    if ($statement === '' || preg_match('/^(CREATE DATABASE|USE)\b/i', $statement)) {
        continue;
    }
    try {
        $pdo->exec($statement);
    } catch (PDOException $exception) {
        if (!str_contains(strtolower($exception->getMessage()), 'duplicate')) {
            throw $exception;
        }
    }
}

require_once __DIR__ . '/migrate.php';
migrate_database($pdo);

$pdo->beginTransaction();
try {
    $user = static function (string $role, string $email, string $password, string $name, string $phone) use ($pdo): int {
        $find = $pdo->prepare('SELECT id FROM users WHERE email = ?');
        $find->execute([$email]);
        $id = $find->fetchColumn();
        if ($id) {
            $pdo->prepare('UPDATE users SET role = ?, full_name = ?, phone = ?, status = \'active\' WHERE id = ?')->execute([$role, $name, $phone, $id]);
            return (int) $id;
        }
        $pdo->prepare('INSERT INTO users (role, email, password_hash, full_name, phone) VALUES (?, ?, ?, ?, ?)')
            ->execute([$role, $email, password_hash($password, PASSWORD_DEFAULT), $name, $phone]);
        return (int) $pdo->lastInsertId();
    };

    $adminId = $user('admin', 'admin@jobportal.test', 'Admin123!', 'System Administrator', '+250788000000');
    $applicantUserId = $user('applicant', 'applicant@demo.com', 'pass123', 'Alice Mugisha', '+250788001001');
    $employerUserId = $user('employer', 'employer@demo.com', 'pass123', 'TechCorp Rwanda', '+250788002002');

    $pdo->prepare('INSERT INTO applicants (user_id, applicant_number, address, bio, preferred_industry, desired_position) VALUES (?, ?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE address = VALUES(address), bio = VALUES(bio), preferred_industry = VALUES(preferred_industry), desired_position = VALUES(desired_position)')
        ->execute([$applicantUserId, 'APP-' . str_pad((string) $applicantUserId, 6, '0', STR_PAD_LEFT), 'Kigali, Rwanda', 'Frontend developer focused on accessible web products.', 'Technology', 'Frontend Developer']);
    $pdo->prepare('INSERT INTO employers (user_id, employer_number, company_name, registration_number, email, phone, address, description, industry, company_size, verification_status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, \'verified\') ON DUPLICATE KEY UPDATE company_name = VALUES(company_name), email = VALUES(email), phone = VALUES(phone), address = VALUES(address), description = VALUES(description), industry = VALUES(industry), company_size = VALUES(company_size), verification_status = \'verified\'')
        ->execute([$employerUserId, 'EMP-' . str_pad((string) $employerUserId, 6, '0', STR_PAD_LEFT), 'TechCorp Rwanda', 'TECH-RW-001', 'employer@demo.com', '+250788002002', 'Kigali, Rwanda', 'A Rwandan technology company building practical digital products.', 'Technology', '51-200']);

    $category = $pdo->prepare('INSERT INTO categories (name, description, industry, created_by) VALUES (?, ?, ?, ?) ON DUPLICATE KEY UPDATE id = LAST_INSERT_ID(id)');
    foreach ([
        ['Information Technology', 'Software, data, infrastructure, and technology roles.', 'Technology'],
        ['Finance', 'Accounting, banking, investment, and financial services.', 'Finance'],
        ['Education', 'Teaching, training, and education technology roles.', 'Education'],
        ['Healthcare', 'Medical, nursing, public health, and care roles.', 'Healthcare'],
        ['Engineering', 'Engineering, construction, and technical design roles.', 'Engineering'],
        ['Hospitality', 'Hotels, restaurants, travel, and customer service roles.', 'Hospitality'],
    ] as [$name, $description, $industry]) {
        $category->execute([$name, $description, $industry, $adminId]);
    }

    $findCategory = $pdo->prepare('SELECT id FROM categories WHERE name = ?');
    $findCategory->execute(['Information Technology']);
    $categoryId = (int) $findCategory->fetchColumn();
    $findEmployer = $pdo->prepare('SELECT id FROM employers WHERE user_id = ?');
    $findEmployer->execute([$employerUserId]);
    $employerId = (int) $findEmployer->fetchColumn();
    $jobCount = (int) $pdo->query('SELECT COUNT(*) FROM jobs')->fetchColumn();
    if ($jobCount === 0) {
        $job = $pdo->prepare('INSERT INTO jobs (employer_id, category_id, job_number, title, company_name, location, description, responsibilities, requirements, benefits, application_process, employment_type, industry, salary_min, salary_max, positions, opens_at, deadline, status, published_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, \'Published\', CURRENT_TIMESTAMP)');
        $jobs = [
            ['Frontend Developer', 'Kigali, Rwanda', 'Build accessible React interfaces for products used across Rwanda.', ['Develop and maintain React applications', 'Collaborate with product and design teams', 'Write tests and documentation'], ['Strong JavaScript and React skills', 'Knowledge of CSS and REST APIs', 'At least two years of experience'], ['Health insurance', 'Learning budget'], 'Submit a CV and cover letter through the portal.', 'Full-time', 'Technology', 800000, 1500000, 1, 30],
            ['Junior Data Analyst', 'Kigali, Rwanda', 'Turn operational data into clear reports and decisions.', ['Clean and analyze datasets', 'Build management dashboards', 'Present findings to stakeholders'], ['Degree in statistics, mathematics, computer science, or related field', 'SQL and spreadsheet skills'], ['Mentorship', 'Medical cover'], 'Applications are reviewed weekly.', 'Full-time', 'Finance', 600000, 1000000, 1, 45],
        ];
        foreach ($jobs as $index => $item) {
            [$title, $location, $description, $responsibilities, $requirements, $benefits, $process, $type, $industry, $min, $max, $positions, $days] = $item;
            $job->execute([$employerId, $categoryId, 'JOB-DEMO-' . ($index + 1), $title, 'TechCorp Rwanda', $location, $description, json_encode($responsibilities), json_encode($requirements), json_encode($benefits), $process, $type, $industry, $min, $max, $positions, date('Y-m-d'), date('Y-m-d', strtotime('+' . $days . ' days'))]);
        }
    }
    $skills = $pdo->prepare('INSERT IGNORE INTO applicant_skills (applicant_id, skill_name) SELECT id, ? FROM applicants WHERE user_id = ?');
    foreach (['React', 'JavaScript', 'CSS', 'SQL'] as $skill) {
        $skills->execute([$skill, $applicantUserId]);
    }
    $pdo->commit();
} catch (Throwable $exception) {
    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }
    throw $exception;
}

echo "Job Portal database ready.\n";
echo "Applicant: applicant@demo.com / pass123\n";
echo "Employer: employer@demo.com / pass123\n";
echo "Admin: admin@jobportal.test / Admin123!\n";
