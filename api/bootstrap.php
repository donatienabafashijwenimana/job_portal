<?php
declare(strict_types=1);

const API_ROOT = __DIR__;

foreach ([API_ROOT . '/vendor/autoload.php', dirname(API_ROOT) . '/vendor/autoload.php'] as $autoload) {
    if (is_file($autoload)) {
        require_once $autoload;
        break;
    }
}

// Load project-local secrets without overriding variables supplied by the shell.
$projectEnvFile = API_ROOT . '/.env';
if (is_file($projectEnvFile)) {
    foreach (file($projectEnvFile, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES) as $line) {
        $line = trim($line);
        if ($line === '' || str_starts_with($line, '#') || !str_contains($line, '=')) {
            continue;
        }
        [$name, $value] = explode('=', $line, 2);
        $name = trim($name);
        $value = trim($value);
        if ($name === '' || getenv($name) !== false) {
            continue;
        }
        if (strlen($value) >= 2 && (($value[0] === '"' && $value[-1] === '"') || ($value[0] === "'" && $value[-1] === "'"))) {
            $value = substr($value, 1, -1);
        }
        putenv($name . '=' . $value);
    }
}

function env_value(string $name, string $default = ''): string
{
    $value = getenv($name);
    return ($value === false || $value === '') ? $default : $value;
}

function config(): array
{
    static $config;
    if ($config !== null) {
        return $config;
    }

    $config = [
        'db_host' => env_value('JOB_PORTAL_DB_HOST', '127.0.0.1'),
        'db_port' => env_value('JOB_PORTAL_DB_PORT', '3306'),
        'db_name' => env_value('JOB_PORTAL_DB_NAME', 'job_portal'),
        'db_user' => env_value('JOB_PORTAL_DB_USER', 'root'),
        'db_password' => env_value('JOB_PORTAL_DB_PASSWORD', '1234'),
        'app_origin' => env_value('JOB_PORTAL_APP_ORIGIN', 'http://127.0.0.1:3000'),
        'smtp_host' => env_value('JOB_PORTAL_SMTP_HOST', 'smtp.gmail.com'),
        'smtp_port' => (int) env_value('JOB_PORTAL_SMTP_PORT', '587'),
        'smtp_username' => env_value('JOB_PORTAL_SMTP_USERNAME'),
        'smtp_password' => env_value('JOB_PORTAL_SMTP_PASSWORD'),
        'smtp_encryption' => env_value('JOB_PORTAL_SMTP_ENCRYPTION', 'tls'),
        'smtp_from_email' => env_value('JOB_PORTAL_SMTP_FROM_EMAIL'),
        'smtp_from_name' => env_value('JOB_PORTAL_SMTP_FROM_NAME', 'JobPortal Rwanda'),
        'upload_dir' => env_value('JOB_PORTAL_UPLOAD_DIR', API_ROOT . '/uploads'),
    ];

    return $config;
}

function send_password_reset_email(string $recipient, string $recipientName, string $resetUrl): void
{
    if (!class_exists('\\PHPMailer\\PHPMailer\\PHPMailer')) {
        throw new RuntimeException('PHPMailer is not installed. Run composer install in the project root.');
    }
    $cfg = config();
    foreach (['smtp_username', 'smtp_password', 'smtp_from_email'] as $key) {
        if ($cfg[$key] === '') {
            throw new RuntimeException('SMTP email configuration is incomplete.');
        }
    }
    $mail = new \PHPMailer\PHPMailer\PHPMailer(true);
    $mail->isSMTP();
    $mail->Host = $cfg['smtp_host'];
    $mail->SMTPAuth = true;
    $mail->Username = $cfg['smtp_username'];
    $mail->Password = $cfg['smtp_password'];
    $mail->Port = $cfg['smtp_port'];
    $mail->SMTPSecure = $cfg['smtp_encryption'] === 'ssl'
        ? \PHPMailer\PHPMailer\PHPMailer::ENCRYPTION_SMTPS
        : \PHPMailer\PHPMailer\PHPMailer::ENCRYPTION_STARTTLS;
    $mail->CharSet = 'UTF-8';
    $mail->setFrom($cfg['smtp_from_email'], $cfg['smtp_from_name']);
    $mail->addAddress($recipient, $recipientName);
    $mail->isHTML(true);
    $mail->Subject = 'Reset your JobPortal password';
    $safeName = htmlspecialchars($recipientName, ENT_QUOTES, 'UTF-8');
    $safeUrl = htmlspecialchars($resetUrl, ENT_QUOTES, 'UTF-8');
    $mail->Body = "<p>Hello {$safeName},</p><p>We received a request to reset your JobPortal password.</p><p><a href=\"{$safeUrl}\">Reset your password</a></p><p>This link expires in 60 minutes and can only be used once. If you did not request this, you can ignore this email.</p>";
    $mail->AltBody = "Reset your JobPortal password: {$resetUrl}\nThis link expires in 60 minutes and can only be used once.";
    $mail->send();
}

function send_cors_headers(): void
{
    $origin = $_SERVER['HTTP_ORIGIN'] ?? '';
    $allowed = config()['app_origin'];
    if ($origin !== '' && hash_equals($allowed, $origin)) {
        header('Access-Control-Allow-Origin: ' . $origin);
        header('Access-Control-Allow-Credentials: true');
    }
    header('Access-Control-Allow-Headers: Content-Type, X-Requested-With');
    header('Access-Control-Allow-Methods: GET, POST, PUT, PATCH, DELETE, OPTIONS');
    header('Vary: Origin');
}

send_cors_headers();
if (($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'OPTIONS') {
    http_response_code(204);
    exit;
}

if (session_status() !== PHP_SESSION_ACTIVE) {
    session_name('job_portal_session');
    session_set_cookie_params([
        'httponly' => true,
        'secure' => false,
        'samesite' => 'Lax',
        'path' => '/',
    ]);
    session_start();
}

function db(): PDO
{
    static $pdo;
    if ($pdo instanceof PDO) {
        return $pdo;
    }

    $cfg = config();
    $dsn = sprintf(
        'mysql:host=%s;port=%s;dbname=%s;charset=utf8mb4',
        $cfg['db_host'],
        $cfg['db_port'],
        $cfg['db_name']
    );
    $pdo = new PDO($dsn, $cfg['db_user'], $cfg['db_password'], [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false,
    ]);
    return $pdo;
}

function json_response(array $payload, int $status = 200): never
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($payload, JSON_UNESCAPED_SLASHES);
    exit;
}

set_exception_handler(static function (Throwable $exception): void {
    error_log('Unhandled API exception: ' . $exception->getMessage());
    json_response(['success' => false, 'message' => 'The server could not complete the request. Please try again later.'], 500);
});

function request_json(): array
{
    $raw = file_get_contents('php://input');
    if ($raw === false || trim($raw) === '') {
        return [];
    }
    $data = json_decode($raw, true);
    if (!is_array($data)) {
        json_response(['success' => false, 'message' => 'Invalid JSON request.'], 400);
    }
    return $data;
}

function require_method(string ...$methods): void
{
    if (!in_array($_SERVER['REQUEST_METHOD'], $methods, true)) {
        header('Allow: ' . implode(', ', $methods));
        json_response(['success' => false, 'message' => 'Method not allowed.'], 405);
    }
}

function current_user(): ?array
{
    return $_SESSION['user'] ?? null;
}

function require_auth(?string ...$roles): array
{
    $user = current_user();
    if ($user === null) {
        json_response(['success' => false, 'message' => 'Authentication required.'], 401);
    }
    if ($roles !== [] && !in_array($user['role'], $roles, true)) {
        json_response(['success' => false, 'message' => 'You are not authorized for this action.'], 403);
    }
    return $user;
}

function clean_text(mixed $value, int $max = 255): string
{
    $text = trim((string) ($value ?? ''));
    return mb_substr($text, 0, $max);
}

function required_text(array $data, string $key, int $max = 255): string
{
    $value = clean_text($data[$key] ?? '', $max);
    if ($value === '') {
        json_response(['success' => false, 'message' => ucfirst(str_replace('_', ' ', $key)) . ' is required.'], 422);
    }
    return $value;
}

function valid_email(string $email): string
{
    $email = strtolower(trim($email));
    if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
        json_response(['success' => false, 'message' => 'A valid email address is required.'], 422);
    }
    return $email;
}

function json_array_value(mixed $value): string
{
    if (is_array($value)) {
        return json_encode(array_values(array_filter(array_map(static fn ($item) => clean_text($item, 500), $value))), JSON_UNESCAPED_UNICODE);
    }
    $lines = preg_split('/\r\n|\r|\n/', (string) $value) ?: [];
    return json_array_value($lines);
}

function decode_json_array(mixed $value): array
{
    if (is_array($value)) {
        return $value;
    }
    $decoded = json_decode((string) $value, true);
    return is_array($decoded) ? $decoded : [];
}

function applicant_completion(PDO $pdo, int $userId, bool $allowCurrentCvUpload = false): array
{
    $statement = $pdo->prepare('SELECT u.full_name, u.email, u.phone, a.id, a.address, a.bio, a.preferred_industry, a.desired_position FROM users u LEFT JOIN applicants a ON a.user_id = u.id WHERE u.id = ?');
    $statement->execute([$userId]);
    $applicant = $statement->fetch();
    $missing = [];

    if (!$applicant || !$applicant['id']) {
        return ['complete' => false, 'missing' => ['Applicant profile'], 'counts' => ['skills' => 0, 'education' => 0, 'experience' => 0, 'documents' => 0]];
    }

    foreach ([
        'full_name' => 'Full name',
        'email' => 'Email',
        'phone' => 'Phone number',
        'address' => 'Address',
        'bio' => 'Professional bio',
        'preferred_industry' => 'Preferred industry',
        'desired_position' => 'Desired position',
    ] as $field => $label) {
        if (trim((string) ($applicant[$field] ?? '')) === '') {
            $missing[] = $label;
        }
    }

    $counts = [];
    foreach ([
        'skills' => 'SELECT COUNT(*) FROM applicant_skills WHERE applicant_id = ?',
        'education' => 'SELECT COUNT(*) FROM applicant_education WHERE applicant_id = ?',
        'experience' => 'SELECT COUNT(*) FROM applicant_experience WHERE applicant_id = ?',
        'documents' => "SELECT COUNT(*) FROM documents WHERE applicant_id = ? AND document_type = 'cv' AND is_current = 1",
    ] as $name => $sql) {
        $count = $pdo->prepare($sql);
        $count->execute([(int) $applicant['id']]);
        $counts[$name] = (int) $count->fetchColumn();
    }

    if ($counts['skills'] < 1) $missing[] = 'At least one skill';
    if ($counts['documents'] < 1 && !$allowCurrentCvUpload) $missing[] = 'A current CV/document';

    return ['complete' => $missing === [], 'missing' => $missing, 'counts' => $counts];
}

function audit(string $action, string $entity, ?int $entityId, ?int $userId, array $metadata = []): void
{
    try {
        $statement = db()->prepare('INSERT INTO audit_logs (user_id, action, entity_type, entity_id, metadata, ip_address) VALUES (?, ?, ?, ?, ?, ?)');
        $statement->execute([$userId, $action, $entity, $entityId, json_encode($metadata), $_SERVER['REMOTE_ADDR'] ?? null]);
    } catch (Throwable $ignored) {
        // Audit failure must not expose database internals to the client.
    }
}

function user_public(array $user): array
{
    unset($user['password_hash']);
    return $user;
}

function set_authenticated_user(array $user): array
{
    $public = user_public($user);
    session_regenerate_id(true);
    $_SESSION['user'] = $public;
    return $public;
}

function parse_id(string $name = 'id'): int
{
    $id = filter_input(INPUT_GET, $name, FILTER_VALIDATE_INT);
    if (!$id || $id < 1) {
        json_response(['success' => false, 'message' => 'A valid ' . $name . ' is required.'], 422);
    }
    return $id;
}

function ensure_upload_dir(): string
{
    $directory = config()['upload_dir'];
    if (!is_dir($directory) && !mkdir($directory, 0750, true) && !is_dir($directory)) {
        json_response(['success' => false, 'message' => 'Upload storage is unavailable.'], 500);
    }
    return $directory;
}

function extension_for_mime(string $mime): ?string
{
    return match ($mime) {
        'application/pdf' => 'pdf',
        'application/msword' => 'doc',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document' => 'docx',
        'image/jpeg' => 'jpg',
        'image/png' => 'png',
        default => null,
    };
}
