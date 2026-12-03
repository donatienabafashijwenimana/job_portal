<?php
declare(strict_types=1);
require __DIR__ . '/bootstrap.php';

require_method('GET', 'POST', 'DELETE');
$method = $_SERVER['REQUEST_METHOD'];

if ($method === 'GET') {
    $user = current_user();
    json_response(['success' => true, 'user' => $user]);
}

if ($method === 'DELETE') {
    $user = current_user();
    if ($user !== null) {
        audit('logout', 'user', (int) $user['id'], (int) $user['id']);
    }
    $_SESSION = [];
    if (ini_get('session.use_cookies')) {
        $params = session_get_cookie_params();
        setcookie(session_name(), '', time() - 42000, $params['path'], '', false, true);
    }
    session_destroy();
    json_response(['success' => true]);
}

$data = request_json();
$action = clean_text($data['action'] ?? 'login');

if ($action === 'login') {
    $email = valid_email(required_text($data, 'email', 190));
    $password = (string) ($data['password'] ?? '');
    if ($password === '') {
        json_response(['success' => false, 'message' => 'Password is required.'], 422);
    }

    $statement = db()->prepare('SELECT * FROM users WHERE email = ? LIMIT 1');
    $statement->execute([$email]);
    $user = $statement->fetch();
    if (!$user || $user['status'] !== 'active' || !password_verify($password, $user['password_hash'])) {
        json_response(['success' => false, 'message' => 'Invalid credentials.'], 401);
    }

    db()->prepare('UPDATE users SET last_login_at = CURRENT_TIMESTAMP WHERE id = ?')->execute([$user['id']]);
    $public = set_authenticated_user($user);
    audit('login', 'user', (int) $user['id'], (int) $user['id']);
    json_response(['success' => true, 'user' => $public]);
}

if ($action === 'register') {
    $email = valid_email(required_text($data, 'email', 190));
    $password = (string) ($data['password'] ?? '');
    $confirm = (string) ($data['confirm_password'] ?? $data['confirmPassword'] ?? '');
    $role = clean_text($data['role'] ?? 'applicant');
    $fullName = required_text($data, 'full_name', 160);
    $phone = clean_text($data['phone'] ?? '', 40);

    if (!in_array($role, ['applicant', 'employer'], true)) {
        json_response(['success' => false, 'message' => 'Only applicant and employer self-registration is allowed.'], 422);
    }
    if (strlen($password) < 8 || !preg_match('/[A-Za-z]/', $password) || !preg_match('/\d/', $password)) {
        json_response(['success' => false, 'message' => 'Password must be at least 8 characters and contain a letter and a number.'], 422);
    }
    if ($password !== $confirm) {
        json_response(['success' => false, 'message' => 'Passwords do not match.'], 422);
    }

    $pdo = db();
    try {
        $pdo->beginTransaction();
        $statement = $pdo->prepare('INSERT INTO users (role, email, password_hash, full_name, phone) VALUES (?, ?, ?, ?, ?)');
        $statement->execute([$role, $email, password_hash($password, PASSWORD_DEFAULT), $fullName, $phone ?: null]);
        $userId = (int) $pdo->lastInsertId();

        if ($role === 'applicant') {
            $number = 'APP-' . str_pad((string) $userId, 6, '0', STR_PAD_LEFT);
            $pdo->prepare('INSERT INTO applicants (user_id, applicant_number) VALUES (?, ?)')->execute([$userId, $number]);
        } else {
            $number = 'EMP-' . str_pad((string) $userId, 6, '0', STR_PAD_LEFT);
            $company = required_text($data, 'company_name', 190);
            $industry = required_text($data, 'industry', 120);
            $address = required_text($data, 'address', 255);
            $pdo->prepare('INSERT INTO employers (user_id, employer_number, company_name, email, phone, address, industry) VALUES (?, ?, ?, ?, ?, ?, ?)')
                ->execute([$userId, $number, $company, $email, $phone, $address, $industry]);
        }
        $pdo->commit();
    } catch (PDOException $exception) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        if ((int) $exception->errorInfo[1] === 1062) {
            json_response(['success' => false, 'message' => 'An account with this email or identification already exists.'], 409);
        }
        throw $exception;
    }

    $statement = db()->prepare('SELECT * FROM users WHERE id = ?');
    $statement->execute([$userId]);
    $public = set_authenticated_user($statement->fetch());
    audit('register', 'user', $userId, $userId, ['role' => $role]);
    json_response(['success' => true, 'user' => $public], 201);
}

json_response(['success' => false, 'message' => 'Unsupported authentication action.'], 400);
