<?php
declare(strict_types=1);

/** The account a guest buyer's gifts belong to, matched by email. Shared by every checkout that needs no sign-in. */
function findOrCreateGuestUser(PDO $pdo, string $email, string $phone, int $now): string {
    $normEmail = strtolower(trim($email));
    $stmt = $pdo->prepare('SELECT id, phone FROM users WHERE LOWER(email) = ? LIMIT 1');
    $stmt->execute([$normEmail]);
    $existing = $stmt->fetch();
    if ($existing && !empty($existing['id'])) {
        if ($phone !== '' && trim((string)($existing['phone'] ?? '')) === '') {
            try {
                $pdo->prepare('UPDATE users SET phone = ? WHERE id = ?')->execute([$phone, (string)$existing['id']]);
            } catch (Throwable $e) {
                // Non-blocking
            }
        }
        return (string)$existing['id'];
    }

    $newId = 'usr_' . substr(bin2hex(random_bytes(8)), 0, 16);
    $namePart = trim(explode('@', $normEmail)[0] ?: 'Guest');
    $displayName = substr(ucfirst(preg_replace('/[^a-zA-Z0-9 ]+/', ' ', $namePart) ?: 'Guest'), 0, 60);

    try {
        $pdo->prepare(
            'INSERT INTO users (id, name, email, phone, password_hash, is_pro, created_at, last_login)
             VALUES (?, ?, ?, ?, \'\', 0, ?, ?)'
        )->execute([$newId, $displayName, $normEmail, $phone, $now, $now]);
        return $newId;
    } catch (Throwable $e) {
        // Handle concurrent insert race gracefully
        $stmt2 = $pdo->prepare('SELECT id FROM users WHERE LOWER(email) = ? LIMIT 1');
        $stmt2->execute([$normEmail]);
        $row2 = $stmt2->fetch();
        if ($row2 && !empty($row2['id'])) {
            return (string)$row2['id'];
        }
        throw $e;
    }
}
