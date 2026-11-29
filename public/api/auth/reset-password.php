<?php
declare(strict_types=1);

require_once __DIR__ . '/../../../app/includes/bootstrap.php';
require_once __DIR__ . '/../../../app/includes/recovery.php';

header('Cache-Control: no-store');

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    json_error(
        'METHOD_NOT_ALLOWED',
        'Gunakan method POST.',
        405
    );
}

$input = read_json_body();

$mode = $input['mode'] ?? null;
$csrf = $input['csrf'] ?? null;

$sessionCsrf = $_SESSION['password_csrf'] ?? null;

if (
    !is_string($csrf) ||
    !is_string($sessionCsrf) ||
    !hash_equals($sessionCsrf, $csrf)
) {
    json_error(
        'INVALID_CSRF',
        'Sesi form tidak valid. Muat ulang halaman.',
        403
    );
}

if (!in_array($mode, ['reset', 'change', 'pin'], true)) {
    json_error(
        'VALIDATION_ERROR',
        'Invalid request mode.',
        422
    );
}

$auth = $_SESSION['auth'] ?? null;

$isCustomer = is_array($auth)
    && ($auth['role'] ?? null) === 'customer'
    && (int) ($auth['user_id'] ?? 0) > 0;

// Admin dan owner tidak boleh memakai endpoint customer.
if ($auth !== null && !$isCustomer) {
    json_error(
        'FORBIDDEN',
        'Akses tidak diizinkan.',
        403
    );
}

if ($mode === 'reset' && $isCustomer) {
    json_error(
        'INVALID_MODE',
        'Gunakan Change Password dari akun Anda.',
        409
    );
}

if ($mode !== 'reset' && !$isCustomer) {
    json_error(
        'UNAUTHORIZED',
        'Silakan login terlebih dahulu.',
        401
    );
}

$newPassword = $input['new_password'] ?? '';
$confirmPassword = $input['confirm_password'] ?? '';
$currentPassword = $input['current_password'] ?? '';
$pin = $input['recovery_pin'] ?? '';
$confirmPin = $input['confirm_pin'] ?? '';

/* ---------- Validation ---------- */

if ($mode !== 'pin') {
    if (
        !is_string($newPassword) ||
        !is_string($confirmPassword) ||
        strlen($newPassword) < 8 ||
        strlen($newPassword) > 72 ||
        str_contains($newPassword, "\0") ||
        !preg_match('/\d/', $newPassword) ||
        $newPassword !== $confirmPassword
    ) {
        json_error(
            'INVALID_PASSWORD',
            'Password harus 8-72 byte, mengandung angka, dan sesuai dengan konfirmasi.',
            422
        );
    }
}

if ($mode === 'reset') {
    $identifier = $input['identifier'] ?? null;

    if (
        !is_string($identifier) ||
        trim($identifier) === '' ||
        strlen($identifier) > 100 ||
        !is_string($pin) ||
        !preg_match('/^[0-9]{6}$/D', $pin)
    ) {
        json_error(
            'VALIDATION_ERROR',
            'Email/nomor HP dan Recovery PIN wajib valid.',
            422
        );
    }

    $identifier = trim($identifier);
    $isEmail = str_contains($identifier, '@');

    if ($isEmail) {
        $identifier = strtolower($identifier);

        if (!filter_var($identifier, FILTER_VALIDATE_EMAIL)) {
            json_error(
                'VALIDATION_ERROR',
                'Format email tidak valid.',
                422
            );
        }
    } else {
        $identifier = normalize_phone($identifier);

        if (!preg_match('/^08\d{8,13}$/', $identifier)) {
            json_error(
                'VALIDATION_ERROR',
                'Format nomor HP tidak valid.',
                422
            );
        }
    }
} else {
    if (
        !is_string($currentPassword) ||
        $currentPassword === '' ||
        strlen($currentPassword) > 72 ||
        str_contains($currentPassword, "\0")
    ) {
        json_error(
            'VALIDATION_ERROR',
            'Password saat ini wajib diisi.',
            422
        );
    }
}

if ($mode === 'pin') {
    if (
        !is_string($pin) ||
        !is_string($confirmPin) ||
        !valid_recovery_pin($pin) ||
        $pin !== $confirmPin
    ) {
        json_error(
            'INVALID_RECOVERY_PIN',
            'Recovery PIN tidak valid atau konfirmasinya berbeda.',
            422
        );
    }
}

/* ---------- Authentication ---------- */

try {
    // Jangan percaya X-Forwarded-For secara langsung.
    $ip = $_SERVER['REMOTE_ADDR'] ?? 'unknown';

    if (!recovery_rate_allow('ip:' . $ip, 30)) {
        json_error(
            'TOO_MANY_ATTEMPTS',
            'Terlalu banyak percobaan. Coba lagi nanti.',
            429
        );
    }

    $pdo->beginTransaction();

    if ($mode === 'reset') {
        $where = $isEmail
            ? 'lower(email) = :identifier'
            : 'phone = :identifier';

        $stmt = $pdo->prepare(
            "SELECT user_id,
                    password_hash,
                    recovery_pin_hash
             FROM users
             WHERE role = 'customer'
               AND $where
             FOR UPDATE"
        );

        $stmt->execute([
            'identifier' => $identifier
        ]);

    } else {
        $stmt = $pdo->prepare(
            "SELECT user_id,
                    password_hash,
                    recovery_pin_hash
             FROM users
             WHERE role = 'customer'
               AND user_id = :user_id
             FOR UPDATE"
        );

        $stmt->execute([
            'user_id' => (int) $auth['user_id']
        ]);
    }

    $user = $stmt->fetch();

    $accountKey = $user
        ? 'account:' . $mode . ':' . $user['user_id']
        : 'unknown:' . $mode . ':' . hash(
            'sha256',
            $identifier ?? (string) ($auth['user_id'] ?? '')
        );

    if (!recovery_rate_allow($accountKey, 5)) {
        $pdo->rollBack();

        json_error(
            'TOO_MANY_ATTEMPTS',
            'Terlalu banyak percobaan. Coba lagi nanti.',
            429
        );
    }

    $dummyHash =
        '$2y$12$Fctyqx33xXy4/RRTTRkdheqD22IqSznpEjJTtySlLmZLGBOJG7oZC';

    if ($mode === 'reset') {
        $storedHash = $user['recovery_pin_hash']
            ?? $dummyHash;

        $verified = verify_recovery_pin(
            $pin,
            $storedHash
        );

        $valid = $user
            && !empty($user['recovery_pin_hash'])
            && $verified;

    } else {
        $storedHash = $user['password_hash']
            ?? $dummyHash;

        $verified = password_verify(
            $currentPassword,
            $storedHash
        );

        $valid = $user
            && !empty($user['password_hash'])
            && $verified;
    }

    if (!$valid) {
        $pdo->rollBack();

        json_error(
            'INVALID_CREDENTIALS',
            'Informasi verifikasi akun tidak valid.',
            401
        );
    }

    /* ---------- Update credentials ---------- */

    if ($mode === 'pin') {
        $update = $pdo->prepare(
            "UPDATE users
             SET recovery_pin_hash = :hash
             WHERE user_id = :user_id
               AND role = 'customer'"
        );

        $update->execute([
            'hash' => hash_recovery_pin($pin),
            'user_id' => $user['user_id']
        ]);

    } else {
        if (
            !empty($user['password_hash']) &&
            password_verify(
                $newPassword,
                $user['password_hash']
            )
        ) {
            $pdo->rollBack();

            json_error(
                'SAME_PASSWORD',
                'Password baru harus berbeda.',
                422
            );
        }

        $update = $pdo->prepare(
            "UPDATE users
             SET password_hash = :hash
             WHERE user_id = :user_id
               AND role = 'customer'"
        );

        $update->execute([
            'hash' => password_hash(
                $newPassword,
                PASSWORD_DEFAULT
            ),
            'user_id' => $user['user_id']
        ]);
    }

    $pdo->commit();

    unset($_SESSION['password_csrf']);

    if ($mode !== 'pin') {
        unset($_SESSION['auth']);
        session_regenerate_id(true);
    }

    json_response([
        'success' => true,
        'message' => $mode === 'pin'
            ? 'Recovery PIN successfully updated.'
            : 'Password successfully updated.'
    ]);

} catch (Throwable $e) {
    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }

    error_log(
        'Password Management Error: ' . $e->getMessage()
    );

    json_error(
        'SERVER_ERROR',
        'Terjadi kesalahan pada server.',
        500
    );
}
