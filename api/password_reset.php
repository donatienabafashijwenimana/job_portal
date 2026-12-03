<?php
declare(strict_types=1);

require __DIR__ . '/bootstrap.php';
require_method('POST');

$data = request_json();
$action = clean_text($data['action'] ?? 'request');
$pdo = db();

if ($action === 'request') {
    $email = valid_email(required_text($data, 'email', 190));
    $response = ['success' => true, 'message' => 'If an account exists for that email, a password reset link has been sent.'];
    $statement = $pdo->prepare("SELECT id, email, full_name FROM users WHERE email = ? AND status = 'active' LIMIT 1");
    $statement->execute([$email]);
    $user = $statement->fetch();

    if ($user) {
        $token = bin2hex(random_bytes(32));
        $tokenHash = hash('sha256', $token);
        $expiresAt = (new DateTimeImmutable('now', new DateTimeZone('UTC')))->modify('+60 minutes')->format('Y-m-d H:i:s');
        $pdo->prepare('UPDATE password_reset_tokens SET used_at = UTC_TIMESTAMP() WHERE user_id = ? AND used_at IS NULL')->execute([$user['id']]);
        $pdo->prepare('INSERT INTO password_reset_tokens (user_id, token_hash, expires_at) VALUES (?, ?, ?)')->execute([$user['id'], $tokenHash, $expiresAt]);
        $resetUrl = rtrim(config()['app_origin'], '/') . '/reset-password?token=' . rawurlencode($token);
        try {
            send_password_reset_email($user['email'], $user['full_name'], $resetUrl);
        } catch (Throwable $exception) {
            $pdo->prepare('DELETE FROM password_reset_tokens WHERE token_hash = ?')->execute([$tokenHash]);
            error_log('Password reset email failed: ' . $exception->getMessage());
            json_response(['success' => false, 'message' => 'The reset email could not be sent. Please try again later.'], 503);
        }
    }
    json_response($response);
}

if ($action === 'reset') {
    $token = clean_text($data['token'] ?? '', 128);
    $password = (string) ($data['password'] ?? '');
    $confirm = (string) ($data['confirm_password'] ?? $data['confirmPassword'] ?? '');
    if (!preg_match('/^[a-f0-9]{64}$/', $token)) {
        json_response(['success' => false, 'message' => 'This reset link is invalid or has expired.'], 422);
    }
    if (strlen($password) < 8 || !preg_match('/[A-Za-z]/', $password) || !preg_match('/\d/', $password)) {
        json_response(['success' => false, 'message' => 'Password must be at least 8 characters and contain a letter and a number.'], 422);
    }
    if ($password !== $confirm) {
        json_response(['success' => false, 'message' => 'Passwords do not match.'], 422);
    }

    $tokenHash = hash('sha256', $token);
    $statement = $pdo->prepare('SELECT pr.id, pr.user_id FROM password_reset_tokens pr INNER JOIN users u ON u.id = pr.user_id WHERE pr.token_hash = ? AND pr.used_at IS NULL AND pr.expires_at > UTC_TIMESTAMP() AND u.status = \'active\' LIMIT 1');
    $statement->execute([$tokenHash]);
    $reset = $statement->fetch();
    if (!$reset) {
        json_response(['success' => false, 'message' => 'This reset link is invalid or has expired.'], 422);
    }

    $pdo->beginTransaction();
    try {
        $pdo->prepare('UPDATE users SET password_hash = ? WHERE id = ?')->execute([password_hash($password, PASSWORD_DEFAULT), $reset['user_id']]);
        $used = $pdo->prepare('UPDATE password_reset_tokens SET used_at = UTC_TIMESTAMP() WHERE id = ? AND used_at IS NULL');
        $used->execute([$reset['id']]);
        if ($used->rowCount() !== 1) {
            throw new RuntimeException('Reset token was already used.');
        }
        $pdo->commit();
        audit('password_reset', 'user', (int) $reset['user_id'], null);
        json_response(['success' => true, 'message' => 'Your password has been reset. You can now log in.']);
    } catch (Throwable $exception) {
        if ($pdo->inTransaction()) $pdo->rollBack();
        throw $exception;
    }
}

json_response(['success' => false, 'message' => 'Unsupported password reset action.'], 400);
