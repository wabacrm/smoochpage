<?php
declare(strict_types=1);

const ALLOWED_CARD_TEMPLATE_KEYS = [
    'sorry', 'miss', 'thanks', 'nystory', 'bday', 'love', 'cheer',
    'loveos', 'bestie', 'membook', 'diwali', 'dinner', 'starlight', 'boardexam', 'openwhen', 'photopuzzle', 'midnightbday', 'bdaycountdown', 'missionmanana', 'bestieworld', 'dilsefm', 'littleworld', 'ourlittleworld', 'supposedtobehere', 'makeyourown', 'oursong', 'nightoflights', 'dilsebook', 'museum3d', 'christmas3d', 'newyear3d', 'dreamybday', 'album3d', 'myhero',
];

const ALLOWED_CARD_THEMES = [
    'parchment', 'blush', 'midnight', 'matcha', 'indian', 'photo',
];

const ALLOWED_CARD_LANGUAGES = ['hinglish', 'english'];

const ALLOWED_GIFT_TYPES = ['rose', 'mithai', 'diya', 'teddy', 'jhumka', 'chai'];

const ALLOWED_SONG_HOSTS = [
    'open.spotify.com',
    'spotify.link',
    'youtube.com',
    'www.youtube.com',
    'm.youtube.com',
    'music.youtube.com',
    'youtu.be',
];

require_once __DIR__ . '/response.php';

function isValidCardId(string $id): bool {
    return preg_match('/^[a-z0-9]{5,16}$/', $id) === 1;
}

function isSafeImageDataUrl(mixed $url): bool {
    if (!is_string($url) || strlen($url) > 450000) {
        return false;
    }
    if (preg_match('/^data:image\/(jpeg|jpg|png|webp);base64,([A-Za-z0-9+\/=]+)$/', $url, $m) !== 1) {
        return false;
    }
    $decoded = base64_decode($m[2], true);
    return is_string($decoded) && $decoded !== '';
}

/** A gift photo must really be a JPEG, PNG or WebP of sensible size, whatever its label says. */
function isSafeGiftPhoto(mixed $url, int $maxLength): bool {
    if (!isSafeImageDataUrl($url) || strlen($url) > $maxLength) {
        return false;
    }
    $info = @getimagesizefromstring((string)base64_decode(substr($url, strpos($url, ',') + 1), true));
    return is_array($info) && in_array($info[2], [IMAGETYPE_JPEG, IMAGETYPE_PNG, IMAGETYPE_WEBP], true)
        && $info[0] > 0 && $info[1] > 0 && $info[0] <= 2000 && $info[1] <= 2000;
}

/**
 * The paid product a special gift is sold as, or null for a classic card. The two share a card key,
 * so this is what keeps a special gift out of the free card API.
 */
function specialGiftProduct(array $clean): ?string {
    $products = ['bday' => 'birthday-island', 'sorry' => 'maan-jao-rooftop', 'thanks' => 'thank-you-khat', 'nystory' => 'new-year-story'];
    $key = (string)($clean['k'] ?? '');
    return isset($products[$key]) && !empty($clean[$key]) ? $products[$key] : null;
}

function isSafeHexColor(mixed $value): bool {
    return is_string($value) && preg_match('/^#[0-9a-fA-F]{3,8}$/', $value) === 1;
}

function isSafeIsoDate(mixed $value): bool {
    if (!is_string($value) || preg_match('/^\d{4}-\d{2}-\d{2}$/', $value) !== 1) {
        return false;
    }
    [$y, $m, $d] = array_map('intval', explode('-', $value));
    return checkdate($m, $d, $y);
}

function sanitizeCardPalette(mixed $pal): ?array {
    if (!is_array($pal)) {
        return null;
    }
    $keys = ['bg', 'card', 'ink', 'mute', 'wine', 'line'];
    $out = [];
    foreach ($keys as $k) {
        if (!isset($pal[$k]) || !isSafeHexColor($pal[$k])) {
            return null;
        }
        $out[$k] = (string)$pal[$k];
    }
    return $out;
}

function sanitizeSongUrl(mixed $url): ?string {
    if (!is_string($url)) {
        return null;
    }
    $trimmed = trim($url);
    if ($trimmed === '' || strlen($trimmed) > 300) {
        return null;
    }
    if (filter_var($trimmed, FILTER_VALIDATE_URL) === false) {
        return null;
    }
    $parts = parse_url($trimmed);
    if (!is_array($parts)) {
        return null;
    }
    $scheme = strtolower((string)($parts['scheme'] ?? ''));
    $host = strtolower((string)($parts['host'] ?? ''));
    if ($scheme !== 'https' || !in_array($host, ALLOWED_SONG_HOSTS, true)) {
        return null;
    }
    return $trimmed;
}

function sanitizeStringList(mixed $items, int $maxItems, int $maxLen): array {
    if (!is_array($items)) {
        return [];
    }
    $out = [];
    foreach ($items as $item) {
        if (count($out) >= $maxItems) {
            break;
        }
        if (!is_string($item) && !is_numeric($item)) {
            continue;
        }
        $val = sanitizeStringInput($item, $maxLen);
        if ($val !== '') {
            $out[] = $val;
        }
    }
    return $out;
}

function stripPrivateCardFields(array $payload): array {
    unset($payload['pc'], $payload['ue']);
    if (isset($payload['pal'])) {
        $safePal = sanitizeCardPalette($payload['pal']);
        if ($safePal !== null) {
            $payload['pal'] = $safePal;
        } else {
            unset($payload['pal']);
        }
    }
    if (isset($payload['song'])) {
        $safeSong = sanitizeSongUrl($payload['song']);
        if ($safeSong !== null) {
            $payload['song'] = $safeSong;
        } else {
            unset($payload['song']);
        }
    }
    return $payload;
}

/**
 * Validates and normalizes a card payload using strict field allowlists.
 * Rejects invalid template keys / malformed uploads via callback `$onError`.
 * Never persists plaintext `pc` (passcode) or `ue` (creator email) in payload JSON.
 */
function sanitizeCardPayloadWithCallback(array $data, callable $onError): array {
    $tplKey = (string)($data['k'] ?? '');
    if (!in_array($tplKey, ALLOWED_CARD_TEMPLATE_KEYS, true)) {
        $onError(400, 'Invalid template key', 'invalid_template');
    }

    $rawTheme = (string)($data['th'] ?? 'parchment');
    $safeTheme = in_array($rawTheme, ALLOWED_CARD_THEMES, true) ? $rawTheme : 'parchment';

    $rawLang = (string)($data['lg'] ?? 'hinglish');
    $safeLang = in_array($rawLang, ALLOWED_CARD_LANGUAGES, true) ? $rawLang : 'hinglish';

    $clean = [
        'k' => $tplKey,
        't' => sanitizeStringInput($data['t'] ?? 'Boo Boo', 30) ?: 'Boo Boo',
        'f' => sanitizeStringInput($data['f'] ?? 'Buggu', 30) ?: 'Buggu',
        'm' => sanitizeStringInput($data['m'] ?? '', 400),
        's' => ($data['s'] ?? 'b') === 'g' ? 'g' : 'b',
        'th' => $safeTheme,
        'lg' => $safeLang,
        'mu' => isset($data['mu']) ? (bool)$data['mu'] : true,
    ];

    if (!empty($data['oc'])) {
        $clean['oc'] = sanitizeStringInput($data['oc'], 48);
    }
    if (!empty($data['pq'])) {
        $clean['pq'] = sanitizeStringInput($data['pq'], 80);
    }
    if (isset($data['pal'])) {
        $safePal = sanitizeCardPalette($data['pal']);
        if ($safePal !== null) {
            $clean['pal'] = $safePal;
        }
    }
    if (!empty($data['p'])) {
        if (!isSafeImageDataUrl($data['p'])) {
            $onError(400, 'Invalid or oversized photo upload', 'invalid_image');
        }
        $clean['p'] = $data['p'];
    }
    if (!empty($data['mem']) && is_array($data['mem'])) {
        $safeMem = [];
        foreach (array_slice($data['mem'], 0, 8) as $m) {
            if (is_array($m) && !empty($m['img']) && isSafeImageDataUrl($m['img'])) {
                $safeMem[] = [
                    'img' => $m['img'],
                    'caption' => sanitizeStringInput($m['caption'] ?? '', 80),
                ];
            }
        }
        if (!empty($safeMem)) {
            $clean['mem'] = $safeMem;
        }
    }

    // Active Module 1 / Couple Keepsake fields (previously dropped by card.php)
    // 1. ts — Days together start date (YYYY-MM-DD)
    if (isset($data['ts']) && isSafeIsoDate($data['ts'])) {
        $clean['ts'] = (string)$data['ts'];
    }

    // 2. cd — Special countdowns
    if (!empty($data['cd']) && is_array($data['cd'])) {
        $safeCd = [];
        foreach (array_slice($data['cd'], 0, 6) as $item) {
            if (!is_array($item)) {
                continue;
            }
            $label = sanitizeStringInput($item['label'] ?? '', 60);
            $date = $item['date'] ?? '';
            if ($label !== '' && isSafeIsoDate($date)) {
                $safeCd[] = ['label' => $label, 'date' => (string)$date];
            }
        }
        if (!empty($safeCd)) {
            $clean['cd'] = $safeCd;
        }
    }

    // 3. gf — Virtual gifts
    if (!empty($data['gf']) && is_array($data['gf'])) {
        $safeGf = [];
        foreach (array_slice($data['gf'], 0, 8) as $item) {
            if (!is_array($item)) {
                continue;
            }
            $type = (string)($item['type'] ?? '');
            if (!in_array($type, ALLOWED_GIFT_TYPES, true)) {
                continue;
            }
            $safeGf[] = [
                'type' => $type,
                'note' => sanitizeStringInput($item['note'] ?? '', 160),
            ];
        }
        if (!empty($safeGf)) {
            $clean['gf'] = $safeGf;
        }
    }

    // 4. ll — Love list (traits / outfits / habits)
    if (!empty($data['ll']) && is_array($data['ll'])) {
        $traits = sanitizeStringList($data['ll']['traits'] ?? [], 10, 60);
        $outfits = sanitizeStringList($data['ll']['outfits'] ?? [], 10, 60);
        $habits = sanitizeStringList($data['ll']['habits'] ?? [], 10, 60);
        if (!empty($traits) || !empty($outfits) || !empty($habits)) {
            $clean['ll'] = [
                'traits' => $traits,
                'outfits' => $outfits,
                'habits' => $habits,
            ];
        }
    }

    // 5. po — Love poem
    if (isset($data['po']) && is_string($data['po'])) {
        $poem = sanitizeStringInput($data['po'], 1200);
        if ($poem !== '') {
            $clean['po'] = $poem;
        }
    }

    // 6. pp — Partner prompt
    if (isset($data['pp']) && is_string($data['pp'])) {
        $prompt = sanitizeStringInput($data['pp'], 200);
        if ($prompt !== '') {
            $clean['pp'] = $prompt;
        }
    }

    // 7. rep — Partner reply
    if (!empty($data['rep']) && is_array($data['rep'])) {
        $thoughts = sanitizeStringInput($data['rep']['thoughts'] ?? '', 500);
        $better = sanitizeStringInput($data['rep']['betterAnswer'] ?? '', 500);
        $updatedAt = isset($data['rep']['updatedAt']) && is_numeric($data['rep']['updatedAt'])
            ? max(0, (int)$data['rep']['updatedAt'])
            : time() * 1000;
        if ($thoughts !== '' || $better !== '') {
            $clean['rep'] = [
                'thoughts' => $thoughts,
                'betterAnswer' => $better,
                'updatedAt' => $updatedAt,
            ];
        }
    }

    // 8. pb — Photo booth mode
    if (isset($data['pb'])) {
        $clean['pb'] = (bool)$data['pb'];
    }

    // 9. song — Safe external HTTPS Spotify/YouTube link
    if (isset($data['song'])) {
        $safeSong = sanitizeSongUrl($data['song']);
        if ($safeSong !== null) {
            $clean['song'] = $safeSong;
        }
    }

    // 10. pr — Proposal section
    if (!empty($data['pr']) && is_array($data['pr'])) {
        $clean['pr'] = [
            'enabled' => (bool)($data['pr']['enabled'] ?? false),
            'message' => sanitizeStringInput($data['pr']['message'] ?? '', 200),
        ];
    }

    // 11. pm — Promises with optional targetDate
    if (!empty($data['pm']) && is_array($data['pm'])) {
        $safePm = [];
        foreach (array_slice($data['pm'], 0, 8) as $item) {
            if (!is_array($item)) {
                continue;
            }
            $text = sanitizeStringInput($item['text'] ?? '', 160);
            if ($text === '') {
                continue;
            }
            $row = ['text' => $text];
            if (isset($item['targetDate']) && isSafeIsoDate($item['targetDate'])) {
                $row['targetDate'] = (string)$item['targetDate'];
            }
            $safePm[] = $row;
        }
        if (!empty($safePm)) {
            $clean['pm'] = $safePm;
        }
    }

    // Preserve bounded legacy keys only if already present on older cards
    foreach (['dt', 'lv', 'gft', 'prm', 'hs', 'dd'] as $legacyKey) {
        if (!isset($data[$legacyKey])) {
            continue;
        }
        $val = $data[$legacyKey];
        if (is_string($val)) {
            $clean[$legacyKey] = sanitizeStringInput($val, 300);
        } elseif (is_bool($val) || is_int($val) || is_float($val)) {
            $clean[$legacyKey] = $val;
        } elseif (is_array($val)) {
            $encoded = json_encode($val, JSON_UNESCAPED_UNICODE);
            if (is_string($encoded) && strlen($encoded) <= 8192) {
                $clean[$legacyKey] = $val;
            }
        }
    }

    if ($tplKey === 'starlight') {
        $rawSl = is_array($data['starlight'] ?? null) ? $data['starlight'] : [];
        $cake = (string)($rawSl['cake'] ?? 'strawberry-blush');
        if (!in_array($cake, ['midnight-chocolate', 'strawberry-blush', 'vanilla-gold'], true)) {
            $cake = 'strawberry-blush';
        }
        $age = null;
        if (isset($rawSl['age']) && $rawSl['age'] !== '' && $rawSl['age'] !== null) {
            $ageInt = (int)$rawSl['age'];
            if ($ageInt < 1 || $ageInt > 120) {
                $onError(400, 'Age must be between 1 and 120', 'invalid_starlight_age');
            }
            $age = $ageInt;
        }
        $rawBalloons = is_array($rawSl['balloons'] ?? null) ? $rawSl['balloons'] : [];
        if (count($rawBalloons) !== 5) {
            $onError(400, 'Starlight requires exactly 5 balloon affirmations', 'invalid_starlight_balloons');
        }
        $safeBalloons = [];
        foreach ($rawBalloons as $b) {
            $msg = sanitizeStringInput($b, 50);
            if (mb_strlen($msg, 'UTF-8') < 2) {
                $onError(400, 'Each balloon affirmation must be 2–50 characters', 'invalid_starlight_balloons');
            }
            $safeBalloons[] = $msg;
        }
        $letter = sanitizeStringInput($rawSl['letter'] ?? ($data['m'] ?? ''), 500);
        if (mb_strlen($letter, 'UTF-8') < 10) {
            $onError(400, 'Starlight letter must be 10–500 characters', 'invalid_starlight_letter');
        }
        $rawPhotos = is_array($rawSl['photos'] ?? null) ? $rawSl['photos'] : [];
        if (count($rawPhotos) > 5) {
            $onError(400, 'Maximum 5 Starlight photos allowed', 'invalid_starlight_photos');
        }
        $safePhotos = [];
        foreach ($rawPhotos as $ph) {
            if (!is_array($ph)) {
                continue;
            }
            $url = trim((string)($ph['url'] ?? ''));
            $isServerMedia = preg_match('/^\/uploads\/media\/[a-f0-9]{16}\/med_[a-f0-9]{16}\.(webp|jpg|png)$/', $url) === 1;
            if (!$isServerMedia && !isSafeImageDataUrl($url)) {
                $onError(400, 'Invalid Starlight photo URL', 'invalid_starlight_photos');
            }
            $safePhotos[] = [
                'url' => $url,
                'caption' => sanitizeStringInput($ph['caption'] ?? '', 60),
            ];
        }
        $clean['m'] = mb_substr($letter, 0, 400, 'UTF-8');
        $clean['starlight'] = [
            'age' => $age,
            'cake' => $cake,
            'balloons' => $safeBalloons,
            'photos' => $safePhotos,
            'letter' => $letter,
        ];
    }

    if ($tplKey === 'boardexam') {
        $rawBe = is_array($data['boardexam'] ?? null) ? $data['boardexam'] : [];
        $examTitle = sanitizeStringInput($rawBe['examTitle'] ?? 'Girlfriend Board Exam', 60);
        if (mb_strlen($examTitle, 'UTF-8') < 2) {
            $examTitle = 'Girlfriend Board Exam';
        }
        $examYear = sanitizeStringInput($rawBe['examYear'] ?? '2026', 12);
        if ($examYear === '') {
            $examYear = '2026';
        }
        $introNote = sanitizeStringInput($rawBe['introNote'] ?? '', 280);
        $allowedTracks = ['romantic-piano', 'sweet-ukulele', 'lofi-heartbeat', 'silent'];
        $musicTrack = (string)($rawBe['musicTrack'] ?? 'romantic-piano');
        if (!in_array($musicTrack, $allowedTracks, true)) {
            $musicTrack = 'romantic-piano';
        }
        $allowedStickers = ['teddy-couple', 'strawberry-cake', 'heart-gem', 'ice-cream', 'ribbon-bow', 'love-letter'];
        $rawStickers = is_array($rawBe['stickers'] ?? null) ? $rawBe['stickers'] : ['teddy-couple', 'strawberry-cake', 'heart-gem', 'ice-cream'];
        $safeStickers = [];
        foreach ($rawStickers as $st) {
            $stKey = (string)$st;
            if (in_array($stKey, $allowedStickers, true) && !in_array($stKey, $safeStickers, true)) {
                $safeStickers[] = $stKey;
                if (count($safeStickers) >= 4) {
                    break;
                }
            }
        }
        if (count($safeStickers) === 0) {
            $safeStickers = ['teddy-couple', 'strawberry-cake'];
        }

        $rawQuestions = is_array($rawBe['questions'] ?? null) ? $rawBe['questions'] : [];
        if (count($rawQuestions) < 3 || count($rawQuestions) > 12) {
            $onError(400, 'Board Exam requires between 3 and 12 questions', 'invalid_boardexam_questions');
        }
        $safeQuestions = [];
        foreach ($rawQuestions as $idx => $q) {
            if (!is_array($q)) {
                $onError(400, 'Invalid Board Exam question entry', 'invalid_boardexam_questions');
            }
            $prompt = sanitizeStringInput($q['prompt'] ?? '', 140);
            if (mb_strlen($prompt, 'UTF-8') < 3) {
                $onError(400, 'Each Board Exam question must be at least 3 characters', 'invalid_boardexam_questions');
            }
            $rawOpts = is_array($q['options'] ?? null) ? $q['options'] : [];
            $safeOpts = [];
            foreach ($rawOpts as $opt) {
                $optClean = sanitizeStringInput($opt, 80);
                if ($optClean !== '') {
                    $safeOpts[] = $optClean;
                }
                if (count($safeOpts) >= 4) {
                    break;
                }
            }
            if (count($safeOpts) < 2) {
                $onError(400, 'Each Board Exam question requires at least 2 answer options', 'invalid_boardexam_questions');
            }
            $correctIdx = (int)($q['correctIndex'] ?? 0);
            if ($correctIdx < 0 || $correctIdx >= count($safeOpts)) {
                $correctIdx = 0;
            }
            $dare = sanitizeStringInput($q['dare'] ?? '', 140);
            if (mb_strlen($dare, 'UTF-8') < 3) {
                $onError(400, 'Each Board Exam question requires a playful dare (min 3 characters)', 'invalid_boardexam_questions');
            }
            $sweetNote = sanitizeStringInput($q['sweetNote'] ?? '', 140);
            $qid = preg_replace('/[^a-zA-Z0-9_-]/', '', (string)($q['id'] ?? ('q_' . ($idx + 1))));
            if ($qid === '') {
                $qid = 'q_' . ($idx + 1);
            }
            $safeQuestions[] = [
                'id' => $qid,
                'prompt' => $prompt,
                'options' => $safeOpts,
                'correctIndex' => $correctIdx,
                'dare' => $dare,
                'sweetNote' => $sweetNote,
            ];
        }

        $certTitle = sanitizeStringInput($rawBe['certificateTitle'] ?? 'Certificate of Love', 60);
        if ($certTitle === '') {
            $certTitle = 'Certificate of Love';
        }
        $passMsg = sanitizeStringInput($rawBe['passMessage'] ?? 'She passed with flying colours and extra cuddles!', 160);
        $hugReward = sanitizeStringInput($rawBe['hugTokenReward'] ?? 'Each Hug Token = 1 long warm hug + sweet treat!', 120);

        $clean['m'] = mb_substr($introNote !== '' ? $introNote : $passMsg, 0, 400, 'UTF-8');
        $clean['boardexam'] = [
            'examTitle' => $examTitle,
            'examYear' => $examYear,
            'introNote' => $introNote,
            'musicTrack' => $musicTrack,
            'stickers' => $safeStickers,
            'questions' => $safeQuestions,
            'certificateTitle' => $certTitle,
            'passMessage' => $passMsg,
            'hugTokenReward' => $hugReward,
        ];
    }

    if ($tplKey === 'openwhen') {
        $rawOw = is_array($data['openwhen'] ?? null) ? $data['openwhen'] : [];
        $allowedThemes = ['kraft', 'blush', 'midnight'];
        $owTheme = (string)($rawOw['theme'] ?? 'kraft');
        if (!in_array($owTheme, $allowedThemes, true)) {
            $owTheme = 'kraft';
        }
        $introNote = sanitizeStringInput($rawOw['introNote'] ?? 'Sealed letters for every kind of day.', 280);
        $closingNote = sanitizeStringInput($rawOw['closingNote'] ?? 'No matter what day it is, I am always right here with you.', 400);
        $allowedTracks = ['warm-acoustic', 'soft-piano', 'rainy-lofi', 'silent'];
        $musicTrack = (string)($rawOw['musicTrack'] ?? 'warm-acoustic');
        if (!in_array($musicTrack, $allowedTracks, true)) {
            $musicTrack = 'warm-acoustic';
        }
        $rawLetters = is_array($rawOw['letters'] ?? null) ? $rawOw['letters'] : [];
        if (count($rawLetters) < 3 || count($rawLetters) > 20) {
            $onError(400, 'Open When Letters requires between 3 and 20 letters', 'invalid_openwhen_letters');
        }
        $safeLetters = [];
        foreach ($rawLetters as $idx => $ltr) {
            if (!is_array($ltr)) {
                $onError(400, 'Invalid letter entry', 'invalid_openwhen_letters');
            }
            $prompt = sanitizeStringInput($ltr['prompt'] ?? '', 80);
            $body = sanitizeStringInput($ltr['body'] ?? '', 1200);
            if (mb_strlen($prompt, 'UTF-8') < 3) {
                $onError(400, 'Each envelope prompt must be at least 3 characters', 'invalid_openwhen_letters');
            }
            if (mb_strlen($body, 'UTF-8') < 5) {
                $onError(400, 'Each letter body must be at least 5 characters', 'invalid_openwhen_letters');
            }
            $unlockDate = trim((string)($ltr['unlockDate'] ?? ''));
            if ($unlockDate !== '' && preg_match('/^\d{4}-\d{2}-\d{2}$/', $unlockDate) !== 1) {
                $unlockDate = '';
            }
            $lid = preg_replace('/[^a-zA-Z0-9_-]/', '', (string)($ltr['id'] ?? ('ltr_' . ($idx + 1))));
            if ($lid === '') {
                $lid = 'ltr_' . ($idx + 1);
            }
            $entry = [
                'id' => $lid,
                'prompt' => $prompt,
                'body' => $body,
            ];
            if ($unlockDate !== '') {
                $entry['unlockDate'] = $unlockDate;
            }
            $safeLetters[] = $entry;
        }
        $clean['m'] = mb_substr($introNote !== '' ? $introNote : $closingNote, 0, 400, 'UTF-8');
        $clean['openwhen'] = [
            'theme' => $owTheme,
            'introNote' => $introNote,
            'closingNote' => $closingNote,
            'musicTrack' => $musicTrack,
            'letters' => $safeLetters,
        ];
    }

    if ($tplKey === 'photopuzzle') {
        $rawPp = is_array($data['photopuzzle'] ?? null) ? $data['photopuzzle'] : [];
        $allowedThemes = ['indigo', 'rose', 'mint', 'noir', 'marigold', 'lagoon', 'paper'];
        $ppTheme = (string)($rawPp['theme'] ?? 'indigo');
        if (!in_array($ppTheme, $allowedThemes, true)) {
            $ppTheme = 'indigo';
        }
        $gridSize = (int)($rawPp['gridSize'] ?? 9);
        if (!in_array($gridSize, [9, 16, 25], true)) {
            $gridSize = 9;
        }
        $photoUrl = trim((string)($rawPp['photoUrl'] ?? ''));
        if ($photoUrl !== '') {
            $isServerMedia = preg_match('/^\/uploads\/media\/[a-f0-9]{16}\/med_[a-f0-9]{16}\.(webp|jpg|png)$/', $photoUrl) === 1;
            if (!$isServerMedia && !isSafeImageDataUrl($photoUrl)) {
                $onError(400, 'Invalid Photo Puzzle image URL', 'invalid_photopuzzle_photo');
            }
        }
        $placeDate = sanitizeStringInput($rawPp['placeDate'] ?? 'Marine Drive · Golden Hour', 80);
        $introLine = sanitizeStringInput($rawPp['introLine'] ?? 'Somebody took this memory apart before you could see it.', 160);
        $storyNote = sanitizeStringInput($rawPp['storyNote'] ?? 'Some moments are too special to show all at once.', 600);
        if (mb_strlen($storyNote, 'UTF-8') < 5) {
            $onError(400, 'Memory story must be at least 5 characters', 'invalid_photopuzzle_story');
        }
        $question = sanitizeStringInput($rawPp['question'] ?? 'Will you make a hundred more memories like this with me?', 160);
        $yesLabel = sanitizeStringInput($rawPp['yesLabel'] ?? 'Yes, always!', 40);
        $noLabel = sanitizeStringInput($rawPp['noLabel'] ?? 'Ask me again', 40);
        $finalReply = sanitizeStringInput($rawPp['finalReply'] ?? 'Best answer ever. Saving this moment forever.', 160);
        $allowedTracks = ['dreamy-chime', 'warm-piano', 'silent'];
        $musicTrack = (string)($rawPp['musicTrack'] ?? 'dreamy-chime');
        if (!in_array($musicTrack, $allowedTracks, true)) {
            $musicTrack = 'dreamy-chime';
        }
        $clean['m'] = mb_substr($storyNote, 0, 400, 'UTF-8');
        $clean['photopuzzle'] = [
            'theme' => $ppTheme,
            'gridSize' => $gridSize,
            'photoUrl' => $photoUrl,
            'placeDate' => $placeDate,
            'introLine' => $introLine,
            'storyNote' => $storyNote,
            'question' => $question,
            'yesLabel' => $yesLabel !== '' ? $yesLabel : 'Yes!',
            'noLabel' => $noLabel !== '' ? $noLabel : 'Wait...',
            'finalReply' => $finalReply,
            'musicTrack' => $musicTrack,
        ];
    }

    if ($tplKey === 'midnightbday') {
        $rawMb = is_array($data['midnightbday'] ?? null) ? $data['midnightbday'] : [];
        $allowedThemes = ['midnight', 'rose', 'noir', 'cream'];
        $mbTheme = (string)($rawMb['theme'] ?? 'midnight');
        if (!in_array($mbTheme, $allowedThemes, true)) {
            $mbTheme = 'midnight';
        }
        $age = sanitizeStringInput($rawMb['age'] ?? '22', 6);
        $alarmSubtitle = sanitizeStringInput($rawMb['alarmSubtitle'] ?? "Don't fall asleep yet... just 3 seconds to go!", 120);
        $rawWishes = is_array($rawMb['wishes'] ?? null) ? $rawMb['wishes'] : [];
        $safeWishes = [];
        foreach (array_slice($rawWishes, 0, 9) as $w) {
            $wt = sanitizeStringInput($w, 160);
            if ($wt !== '') {
                $safeWishes[] = $wt;
            }
        }
        if (count($safeWishes) < 3) {
            $onError(400, 'Midnight Birthday Bash requires at least 3 balloon wishes', 'invalid_midnightbday_wishes');
        }
        $cakeWishPrompt = sanitizeStringInput($rawMb['cakeWishPrompt'] ?? 'Close your eyes, tap the candles, and make your biggest birthday wish.', 200);
        $letterTitle = sanitizeStringInput($rawMb['letterTitle'] ?? 'A midnight note for you', 80);
        $letterBody = sanitizeStringInput($rawMb['letterBody'] ?? 'Happy Birthday! Here is to your brightest chapter yet.', 1000);
        $rawMemories = is_array($rawMb['memories'] ?? null) ? $rawMb['memories'] : [];
        $safeMemories = [];
        foreach (array_slice($rawMemories, 0, 6) as $idx => $mem) {
            if (!is_array($mem)) continue;
            $cap = sanitizeStringInput($mem['caption'] ?? '', 80);
            $pUrl = trim((string)($mem['photoUrl'] ?? ''));
            if ($pUrl !== '') {
                $isServerMedia = preg_match('/^\/uploads\/media\/[a-f0-9]{16}\/med_[a-f0-9]{16}\.(webp|jpg|png)$/', $pUrl) === 1;
                $isSvgData = str_starts_with($pUrl, 'data:image/svg+xml');
                if (!$isServerMedia && !$isSvgData && !isSafeImageDataUrl($pUrl)) {
                    $onError(400, 'Invalid Midnight Birthday memory photo URL', 'invalid_midnightbday_photo');
                }
            }
            $safeMemories[] = [
                'id' => preg_replace('/[^a-zA-Z0-9_-]/', '', (string)($mem['id'] ?? ('mem_' . ($idx + 1)))),
                'caption' => $cap !== '' ? $cap : ('Memory #' . ($idx + 1)),
                'photoUrl' => $pUrl,
            ];
        }
        $rawPrizes = is_array($rawMb['prizes'] ?? null) ? $rawMb['prizes'] : [];
        $safePrizes = [];
        foreach (array_slice($rawPrizes, 0, 8) as $p) {
            $pt = sanitizeStringInput($p, 50);
            if ($pt !== '') {
                $safePrizes[] = $pt;
            }
        }
        if (count($safePrizes) < 4) {
            $onError(400, 'Midnight Birthday Bash requires at least 4 wheel prizes', 'invalid_midnightbday_prizes');
        }
        $finaleNote = sanitizeStringInput($rawMb['finaleNote'] ?? 'Happy Birthday! Tap anywhere in the sky to light up your midnight fireworks.', 240);
        $allowedTracks = ['blue', 'midnight-chime', 'party-sparkle', 'silent'];
        $musicTrack = (string)($rawMb['musicTrack'] ?? 'midnight-chime');
        if (!in_array($musicTrack, $allowedTracks, true)) {
            $musicTrack = 'midnight-chime';
        }
        $clean['m'] = mb_substr($letterBody !== '' ? $letterBody : $finaleNote, 0, 400, 'UTF-8');
        $clean['midnightbday'] = [
            'age' => $age,
            'theme' => $mbTheme,
            'alarmSubtitle' => $alarmSubtitle,
            'wishes' => $safeWishes,
            'cakeWishPrompt' => $cakeWishPrompt,
            'letterTitle' => $letterTitle,
            'letterBody' => $letterBody,
            'memories' => $safeMemories,
            'prizes' => $safePrizes,
            'finaleNote' => $finaleNote,
            'musicTrack' => $musicTrack,
        ];
    }

    if ($tplKey === 'bdaycountdown') {
        $rawBc = is_array($data['bdaycountdown'] ?? null) ? $data['bdaycountdown'] : [];
        $allowedThemes = ['blush', 'peach', 'midnight', 'lavender'];
        $bcTheme = (string)($rawBc['theme'] ?? 'blush');
        if (!in_array($bcTheme, $allowedThemes, true)) {
            $bcTheme = 'blush';
        }
        $birthdayDate = trim((string)($rawBc['birthdayDate'] ?? ''));
        if ($birthdayDate !== '' && preg_match('/^\d{4}-\d{2}-\d{2}$/', $birthdayDate) !== 1) {
            $birthdayDate = '';
        }
        $introLine = sanitizeStringInput($rawBc['introLine'] ?? 'A 7-day birthday countdown of little surprises for you.', 200);
        $rawDays = is_array($rawBc['days'] ?? null) ? $rawBc['days'] : [];
        if (count($rawDays) < 3 || count($rawDays) > 14) {
            $onError(400, 'Birthday Countdown requires between 3 and 14 days', 'invalid_bdaycountdown_days');
        }
        $allowedReveals = ['gift', 'scratch', 'envelope', 'balloon', 'polaroid'];
        $safeDays = [];
        foreach ($rawDays as $idx => $dItem) {
            if (!is_array($dItem)) continue;
            $msg = sanitizeStringInput($dItem['message'] ?? '', 260);
            if ($msg === '') {
                $onError(400, 'Each countdown day needs a surprise message', 'invalid_bdaycountdown_days');
            }
            $rType = (string)($dItem['revealType'] ?? 'gift');
            if (!in_array($rType, $allowedReveals, true)) {
                $rType = 'gift';
            }
            $safeDays[] = [
                'day' => (int)($dItem['day'] ?? ($idx + 1)),
                'title' => sanitizeStringInput($dItem['title'] ?? ('Day ' . ($idx + 1)), 60),
                'revealType' => $rType,
                'message' => $msg,
            ];
        }
        $finaleTitle = sanitizeStringInput($rawBc['finaleTitle'] ?? 'Happy Birthday!', 90);
        $finaleLetter = sanitizeStringInput($rawBc['finaleLetter'] ?? 'Have the happiest birthday ever!', 1000);
        if (mb_strlen($finaleLetter, 'UTF-8') < 5) {
            $onError(400, 'Grand Finale letter must be at least 5 characters', 'invalid_bdaycountdown_letter');
        }
        $allowedTracks = ['warm-chime', 'party-sparkle', 'silent'];
        $musicTrack = (string)($rawBc['musicTrack'] ?? 'warm-chime');
        if (!in_array($musicTrack, $allowedTracks, true)) {
            $musicTrack = 'warm-chime';
        }
        $clean['m'] = mb_substr($finaleLetter, 0, 400, 'UTF-8');
        $clean['bdaycountdown'] = [
            'birthdayDate' => $birthdayDate,
            'theme' => $bcTheme,
            'introLine' => $introLine,
            'days' => $safeDays,
            'finaleTitle' => $finaleTitle,
            'finaleLetter' => $finaleLetter,
            'musicTrack' => $musicTrack,
        ];
    }

    if ($tplKey === 'missionmanana') {
        $rawMm = is_array($data['missionmanana'] ?? null) ? $data['missionmanana'] : [];
        $allowedThemes = ['plum', 'pink', 'blue', 'green'];
        $mmTheme = (string)($rawMm['theme'] ?? 'plum');
        if (!in_array($mmTheme, $allowedThemes, true)) {
            $mmTheme = 'plum';
        }
        $doorSign = sanitizeStringInput($rawMm['doorSign'] ?? 'Naraz hoon · disturb mat karo', 80);
        $mistakeLine = sanitizeStringInput($rawMm['mistakeLine'] ?? 'Pata hai meri galti thi.', 160);
        $couponTitle = sanitizeStringInput($rawMm['couponTitle'] ?? '1x Momos + Ice Cream Treat', 80);
        if ($couponTitle === '') {
            $onError(400, 'Apology coupon title is required', 'invalid_missionmanana_coupon');
        }
        $couponNote = sanitizeStringInput($rawMm['couponNote'] ?? 'Valid anytime!', 120);
        $rawPromises = is_array($rawMm['promises'] ?? null) ? $rawMm['promises'] : [];
        $safePromises = [];
        foreach (array_slice($rawPromises, 0, 5) as $p) {
            $pt = sanitizeStringInput($p, 160);
            if ($pt !== '') {
                $safePromises[] = $pt;
            }
        }
        if (count($safePromises) < 2) {
            $onError(400, 'Mission Manana requires at least 2 promises', 'invalid_missionmanana_promises');
        }
        $maafiLetter = sanitizeStringInput($rawMm['maafiLetter'] ?? 'Dil se sorry!', 1000);
        if (mb_strlen($maafiLetter, 'UTF-8') < 5) {
            $onError(400, 'Maafi Patra must be at least 5 characters', 'invalid_missionmanana_letter');
        }
        $allowedTracks = ['soft-guitar', 'warm-piano', 'silent'];
        $musicTrack = (string)($rawMm['musicTrack'] ?? 'soft-guitar');
        if (!in_array($musicTrack, $allowedTracks, true)) {
            $musicTrack = 'soft-guitar';
        }
        $clean['m'] = mb_substr($maafiLetter, 0, 400, 'UTF-8');
        $clean['missionmanana'] = [
            'theme' => $mmTheme,
            'doorSign' => $doorSign,
            'mistakeLine' => $mistakeLine,
            'couponTitle' => $couponTitle,
            'couponNote' => $couponNote,
            'promises' => $safePromises,
            'maafiLetter' => $maafiLetter,
            'musicTrack' => $musicTrack,
        ];
    }

    if ($tplKey === 'bestieworld') {
        $rawBw = is_array($data['bestieworld'] ?? null) ? $data['bestieworld'] : [];
        $allowedThemes = ['original', 'lavender', 'ocean'];
        $bwTheme = (string)($rawBw['theme'] ?? 'original');
        if (!in_array($bwTheme, $allowedThemes, true)) {
            $bwTheme = 'original';
        }
        $welcomeLine = sanitizeStringInput($rawBw['welcomeLine'] ?? 'I made a tiny world just for you. Come in?', 160);
        $rawMemories = is_array($rawBw['memories'] ?? null) ? $rawBw['memories'] : [];
        $safeMemories = [];
        foreach (array_slice($rawMemories, 0, 8) as $idx => $mem) {
            if (!is_array($mem)) continue;
            $title = sanitizeStringInput($mem['title'] ?? '', 60);
            $note = sanitizeStringInput($mem['note'] ?? '', 220);
            if ($title === '' || $note === '') continue;
            $safeMemories[] = [
                'id' => preg_replace('/[^a-zA-Z0-9_-]/', '', (string)($mem['id'] ?? ('bm_' . ($idx + 1)))),
                'date' => sanitizeStringInput($mem['date'] ?? '', 30),
                'title' => $title,
                'note' => $note,
            ];
        }
        if (count($safeMemories) < 2) {
            $onError(400, 'Bestie World requires at least 2 memory cards', 'invalid_bestieworld_memories');
        }
        $rawQuiz = is_array($rawBw['quiz'] ?? null) ? $rawBw['quiz'] : [];
        $safeQuiz = [];
        foreach (array_slice($rawQuiz, 0, 6) as $q) {
            if (!is_array($q)) continue;
            $qText = sanitizeStringInput($q['question'] ?? '', 140);
            $opts = is_array($q['options'] ?? null) ? array_values(array_map(static fn($o) => sanitizeStringInput($o, 60), array_slice($q['options'], 0, 4))) : [];
            if ($qText === '' || count($opts) < 2) continue;
            $safeQuiz[] = [
                'question' => $qText,
                'options' => $opts,
                'correctIndex' => max(0, min(count($opts) - 1, (int)($q['correctIndex'] ?? 0))),
            ];
        }
        $rawJar = is_array($rawBw['jarNotes'] ?? null) ? $rawBw['jarNotes'] : [];
        $safeJar = [];
        foreach (array_slice($rawJar, 0, 8) as $n) {
            $nt = sanitizeStringInput($n, 160);
            if ($nt !== '') $safeJar[] = $nt;
        }
        if (count($safeJar) < 2) {
            $onError(400, 'Bestie World requires at least 2 Thank-You Jar notes', 'invalid_bestieworld_jar');
        }
        $closingMessage = sanitizeStringInput($rawBw['closingMessage'] ?? 'Besties forever!', 600);
        if (mb_strlen($closingMessage, 'UTF-8') < 5) {
            $onError(400, 'Closing message must be at least 5 characters', 'invalid_bestieworld_closing');
        }
        $allowedTracks = ['sunny-ukulele', 'warm-piano', 'silent'];
        $musicTrack = (string)($rawBw['musicTrack'] ?? 'sunny-ukulele');
        if (!in_array($musicTrack, $allowedTracks, true)) {
            $musicTrack = 'sunny-ukulele';
        }
        $clean['m'] = mb_substr($closingMessage, 0, 400, 'UTF-8');
        $clean['bestieworld'] = [
            'theme' => $bwTheme,
            'welcomeLine' => $welcomeLine,
            'memories' => $safeMemories,
            'quiz' => $safeQuiz,
            'jarNotes' => $safeJar,
            'closingMessage' => $closingMessage,
            'musicTrack' => $musicTrack,
        ];
    }

    if ($tplKey === 'dilsefm') {
        $rawFm = is_array($data['dilsefm'] ?? null) ? $data['dilsefm'] : [];
        $allowedThemes = ['pastel', 'midnight', 'mint'];
        $fmTheme = (string)($rawFm['theme'] ?? 'pastel');
        if (!in_array($fmTheme, $allowedThemes, true)) {
            $fmTheme = 'pastel';
        }
        $rjName = sanitizeStringInput($rawFm['rjName'] ?? 'RJ Aarav', 50);
        $rawStations = is_array($rawFm['stations'] ?? null) ? $rawFm['stations'] : [];
        $safeStations = [];
        foreach (array_slice($rawStations, 0, 6) as $st) {
            if (!is_array($st)) continue;
            $freq = sanitizeStringInput($st['freq'] ?? '', 12);
            $label = sanitizeStringInput($st['label'] ?? '', 60);
            $ded = sanitizeStringInput($st['dedication'] ?? '', 260);
            if ($freq === '' || $ded === '') continue;
            $safeStations[] = [
                'freq' => $freq,
                'label' => $label !== '' ? $label : $freq,
                'dedication' => $ded,
            ];
        }
        if (count($safeStations) < 3) {
            $onError(400, 'Dil Se FM requires at least 3 radio stations', 'invalid_dilsefm_stations');
        }
        $secretMessage = sanitizeStringInput($rawFm['secretMessage'] ?? '143.0 FM!', 600);
        if (mb_strlen($secretMessage, 'UTF-8') < 5) {
            $onError(400, 'Secret station message must be at least 5 characters', 'invalid_dilsefm_secret');
        }
        $allowedTracks = ['lofi-radio', 'warm-acoustic', 'silent'];
        $musicTrack = (string)($rawFm['musicTrack'] ?? 'lofi-radio');
        if (!in_array($musicTrack, $allowedTracks, true)) {
            $musicTrack = 'lofi-radio';
        }
        $clean['m'] = mb_substr($secretMessage, 0, 400, 'UTF-8');
        $clean['dilsefm'] = [
            'rjName' => $rjName,
            'theme' => $fmTheme,
            'stations' => $safeStations,
            'secretMessage' => $secretMessage,
            'musicTrack' => $musicTrack,
        ];
    }

    if ($tplKey === 'littleworld') {
        $rawLw = is_array($data['littleworld'] ?? null) ? $data['littleworld'] : [];
        $allowedThemes = ['original', 'lavender', 'ocean'];
        $lwTheme = (string)($rawLw['theme'] ?? 'original');
        if (!in_array($lwTheme, $allowedThemes, true)) {
            $lwTheme = 'original';
        }
        $tagline = sanitizeStringInput($rawLw['tagline'] ?? 'for-you.our-little.world', 80);
        $rawMemories = is_array($rawLw['memories'] ?? null) ? $rawLw['memories'] : [];
        $safeMemories = [];
        foreach (array_slice($rawMemories, 0, 8) as $idx => $mem) {
            if (!is_array($mem)) continue;
            $cap = sanitizeStringInput($mem['caption'] ?? '', 80);
            $pUrl = trim((string)($mem['photoUrl'] ?? ''));
            if ($pUrl !== '') {
                $isServerMedia = preg_match('/^\/uploads\/media\/[a-f0-9]{16}\/med_[a-f0-9]{16}\.(webp|jpg|png)$/', $pUrl) === 1;
                $isSvgData = str_starts_with($pUrl, 'data:image/svg+xml');
                if (!$isServerMedia && !$isSvgData && !isSafeImageDataUrl($pUrl)) {
                    $onError(400, 'Invalid Little World photo URL', 'invalid_littleworld_photo');
                }
            }
            $safeMemories[] = [
                'id' => preg_replace('/[^a-zA-Z0-9_-]/', '', (string)($mem['id'] ?? ('lw_' . ($idx + 1)))),
                'caption' => $cap !== '' ? $cap : ('Memory #' . ($idx + 1)),
                'photoUrl' => $pUrl,
            ];
        }
        $letterTitle = sanitizeStringInput($rawLw['letterTitle'] ?? 'A little letter for you', 80);
        $letterBody = sanitizeStringInput($rawLw['letterBody'] ?? 'You are my favorite corner of the world.', 1000);
        if (mb_strlen($letterBody, 'UTF-8') < 5) {
            $onError(400, 'Letter body must be at least 5 characters', 'invalid_littleworld_letter');
        }
        $songTitle = sanitizeStringInput($rawLw['songTitle'] ?? 'Our Midnight Song', 60);
        $songArtist = sanitizeStringInput($rawLw['songArtist'] ?? 'Our Mix', 60);
        $songNote = sanitizeStringInput($rawLw['songNote'] ?? 'Reminds me of us.', 180);
        $giftSurprise = sanitizeStringInput($rawLw['giftSurprise'] ?? '1x Weekend Date', 180);
        $secretHint = sanitizeStringInput($rawLw['secretHint'] ?? 'Tap to unlock', 80);
        $secretMessage = sanitizeStringInput($rawLw['secretMessage'] ?? 'Always you.', 500);
        if (mb_strlen($secretMessage, 'UTF-8') < 5) {
            $onError(400, 'Secret message must be at least 5 characters', 'invalid_littleworld_secret');
        }
        $allowedTracks = ['soft-piano', 'warm-acoustic', 'silent'];
        $musicTrack = (string)($rawLw['musicTrack'] ?? 'soft-piano');
        if (!in_array($musicTrack, $allowedTracks, true)) {
            $musicTrack = 'soft-piano';
        }
        $clean['m'] = mb_substr($letterBody, 0, 400, 'UTF-8');
        $clean['littleworld'] = [
            'theme' => $lwTheme,
            'tagline' => $tagline,
            'memories' => $safeMemories,
            'letterTitle' => $letterTitle,
            'letterBody' => $letterBody,
            'songTitle' => $songTitle,
            'songArtist' => $songArtist,
            'songNote' => $songNote,
            'giftSurprise' => $giftSurprise,
            'secretHint' => $secretHint,
            'secretMessage' => $secretMessage,
            'musicTrack' => $musicTrack,
        ];
    }

    if ($tplKey === 'ourlittleworld') {
        $rawOlw = is_array($data['ourlittleworld'] ?? null) ? $data['ourlittleworld'] : [];
        $allowedThemes = ['original', 'lavender', 'ocean'];
        $olwTheme = (string)($rawOlw['theme'] ?? 'original');
        if (!in_array($olwTheme, $allowedThemes, true)) {
            $olwTheme = 'original';
        }
        $openingLine = sanitizeStringInput($rawOlw['openingLine'] ?? 'I made a tiny place for us.', 120);
        $rawMoments = is_array($rawOlw['moments'] ?? null) ? $rawOlw['moments'] : [];
        $safeMoments = [];
        foreach (array_slice($rawMoments, 0, 8) as $idx => $mem) {
            if (!is_array($mem)) continue;
            $cap = sanitizeStringInput($mem['caption'] ?? '', 80);
            $pUrl = trim((string)($mem['photoUrl'] ?? ''));
            if ($pUrl !== '') {
                $isServerMedia = preg_match('/^\/uploads\/media\/[a-f0-9]{16}\/med_[a-f0-9]{16}\.(webp|jpg|png)$/', $pUrl) === 1;
                $isSvgData = str_starts_with($pUrl, 'data:image/svg+xml');
                if (!$isServerMedia && !$isSvgData && !isSafeImageDataUrl($pUrl)) {
                    $onError(400, 'Invalid Our Little World photo URL', 'invalid_olw_photo');
                }
            }
            $safeMoments[] = [
                'id' => preg_replace('/[^a-zA-Z0-9_-]/', '', (string)($mem['id'] ?? ('om_' . ($idx + 1)))),
                'date' => sanitizeStringInput($mem['date'] ?? '', 30),
                'caption' => $cap !== '' ? $cap : ('Moment #' . ($idx + 1)),
                'photoUrl' => $pUrl,
            ];
        }
        $rawChats = is_array($rawOlw['chats'] ?? null) ? $rawOlw['chats'] : [];
        $safeChats = [];
        foreach (array_slice($rawChats, 0, 10) as $c) {
            if (!is_array($c)) continue;
            $txt = sanitizeStringInput($c['text'] ?? '', 200);
            if ($txt === '') continue;
            $safeChats[] = [
                'who' => ($c['who'] ?? 'you') === 'me' ? 'me' : 'you',
                'text' => $txt,
            ];
        }
        if (count($safeChats) < 2) {
            $onError(400, 'Our Little World requires at least 2 chat messages', 'invalid_olw_chats');
        }
        $cassetteTitle = sanitizeStringInput($rawOlw['cassetteTitle'] ?? 'Side A · Late Night Us', 60);
        $cassetteNote = sanitizeStringInput($rawOlw['cassetteNote'] ?? 'Press play.', 180);
        $secretNote = sanitizeStringInput($rawOlw['secretNote'] ?? 'Always you.', 500);
        $afterHoursNote = sanitizeStringInput($rawOlw['afterHoursNote'] ?? 'Right here with you.', 500);
        if (mb_strlen($secretNote, 'UTF-8') < 5 || mb_strlen($afterHoursNote, 'UTF-8') < 5) {
            $onError(400, 'Secret and After Hours notes must be at least 5 characters', 'invalid_olw_notes');
        }
        $allowedTracks = ['warm-lofi', 'soft-piano', 'silent'];
        $musicTrack = (string)($rawOlw['musicTrack'] ?? 'warm-lofi');
        if (!in_array($musicTrack, $allowedTracks, true)) {
            $musicTrack = 'warm-lofi';
        }
        $clean['m'] = mb_substr($secretNote, 0, 400, 'UTF-8');
        $clean['ourlittleworld'] = [
            'theme' => $olwTheme,
            'openingLine' => $openingLine,
            'moments' => $safeMoments,
            'chats' => $safeChats,
            'cassetteTitle' => $cassetteTitle,
            'cassetteNote' => $cassetteNote,
            'secretNote' => $secretNote,
            'afterHoursNote' => $afterHoursNote,
            'musicTrack' => $musicTrack,
        ];
    }

    if ($tplKey === 'supposedtobehere') {
        $rawS = is_array($data['supposedtobehere'] ?? null) ? $data['supposedtobehere'] : [];
        $allowedThemes = ['daylight', 'golden', 'twilight'];
        $sTheme = (string)($rawS['theme'] ?? 'daylight');
        if (!in_array($sTheme, $allowedThemes, true)) {
            $sTheme = 'daylight';
        }
        $openingSubtitle = sanitizeStringInput($rawS['openingSubtitle'] ?? 'Today was just another day.', 160);
        $rawDrafts = is_array($rawS['unsentDrafts'] ?? null) ? $rawS['unsentDrafts'] : [];
        $safeDrafts = [];
        foreach (array_slice($rawDrafts, 0, 6) as $d) {
            $dt = sanitizeStringInput($d, 200);
            if ($dt !== '') $safeDrafts[] = $dt;
        }
        if (count($safeDrafts) < 2) {
            $onError(400, 'Requires at least 2 unsent text drafts', 'invalid_supposedtobehere_drafts');
        }
        $rawTold = is_array($rawS['wouldHaveTold'] ?? null) ? $rawS['wouldHaveTold'] : [];
        $safeTold = [];
        foreach (array_slice($rawTold, 0, 6) as $t) {
            $tt = sanitizeStringInput($t, 200);
            if ($tt !== '') $safeTold[] = $tt;
        }
        $ifYouWereHere = sanitizeStringInput($rawS['ifYouWereHere'] ?? 'We would have stayed out past sunset.', 260);
        $keepsakeNote = sanitizeStringInput($rawS['keepsakeNote'] ?? 'Missing you always.', 1000);
        if (mb_strlen($keepsakeNote, 'UTF-8') < 5) {
            $onError(400, 'Keepsake note must be at least 5 characters', 'invalid_supposedtobehere_note');
        }
        $goodnightLine = sanitizeStringInput($rawS['goodnightLine'] ?? 'Goodnight.', 200);
        $allowedTracks = ['soft-piano', 'rainy-lofi', 'silent'];
        $musicTrack = (string)($rawS['musicTrack'] ?? 'soft-piano');
        if (!in_array($musicTrack, $allowedTracks, true)) {
            $musicTrack = 'soft-piano';
        }
        $clean['m'] = mb_substr($keepsakeNote, 0, 400, 'UTF-8');
        $clean['supposedtobehere'] = [
            'theme' => $sTheme,
            'openingSubtitle' => $openingSubtitle,
            'unsentDrafts' => $safeDrafts,
            'wouldHaveTold' => $safeTold,
            'ifYouWereHere' => $ifYouWereHere,
            'keepsakeNote' => $keepsakeNote,
            'goodnightLine' => $goodnightLine,
            'musicTrack' => $musicTrack,
        ];
    }

    if ($tplKey === 'makeyourown') {
        $rawM = is_array($data['makeyourown'] ?? null) ? $data['makeyourown'] : [];
        $allowedThemes = ['cream', 'blush', 'lavender', 'midnight'];
        $mTheme = (string)($rawM['theme'] ?? 'cream');
        if (!in_array($mTheme, $allowedThemes, true)) {
            $mTheme = 'cream';
        }
        $coverPrompt = sanitizeStringInput($rawM['coverPrompt'] ?? 'I made something just for you.', 160);
        $rawPages = is_array($rawM['pages'] ?? null) ? $rawM['pages'] : [];
        $allowedKinds = ['note', 'scratch', 'question'];
        $safePages = [];
        foreach (array_slice($rawPages, 0, 8) as $idx => $pg) {
            if (!is_array($pg)) continue;
            $title = sanitizeStringInput($pg['title'] ?? '', 80);
            $body = sanitizeStringInput($pg['body'] ?? '', 600);
            if ($title === '' || $body === '') continue;
            $kind = (string)($pg['kind'] ?? 'note');
            if (!in_array($kind, $allowedKinds, true)) $kind = 'note';
            $row = [
                'id' => preg_replace('/[^a-zA-Z0-9_-]/', '', (string)($pg['id'] ?? ('p_' . ($idx + 1)))),
                'kind' => $kind,
                'sticker' => sanitizeStringInput($pg['sticker'] ?? '💖', 8),
                'title' => $title,
                'body' => $body,
            ];
            $pUrl = trim((string)($pg['photoUrl'] ?? ''));
            if ($pUrl !== '') {
                $isServerMedia = preg_match('/^\/uploads\/media\/[a-f0-9]{16}\/med_[a-f0-9]{16}\.(webp|jpg|png)$/', $pUrl) === 1;
                if (!$isServerMedia && !isSafeImageDataUrl($pUrl)) {
                    $onError(400, 'Invalid Make Your Own photo URL', 'invalid_makeyourown_photo');
                }
                $row['photoUrl'] = $pUrl;
            }
            $safePages[] = $row;
        }
        if (count($safePages) < 2) {
            $onError(400, 'Make Your Own requires at least 2 custom pages', 'invalid_makeyourown_pages');
        }
        $allowedTracks = ['soft-piano', 'warm-acoustic', 'silent'];
        $musicTrack = (string)($rawM['musicTrack'] ?? 'soft-piano');
        if (!in_array($musicTrack, $allowedTracks, true)) $musicTrack = 'soft-piano';
        $clean['m'] = mb_substr($safePages[0]['body'], 0, 400, 'UTF-8');
        $clean['makeyourown'] = [
            'theme' => $mTheme,
            'coverPrompt' => $coverPrompt,
            'pages' => $safePages,
            'musicTrack' => $musicTrack,
        ];
    }

    if ($tplKey === 'oursong') {
        $rawOs = is_array($data['oursong'] ?? null) ? $data['oursong'] : [];
        $allowedThemes = ['plum', 'midnight', 'rose'];
        $osTheme = (string)($rawOs['theme'] ?? 'plum');
        if (!in_array($osTheme, $allowedThemes, true)) $osTheme = 'plum';
        $songTitle = sanitizeStringInput($rawOs['songTitle'] ?? 'You Are My Favourite Song', 80);
        $rawFrames = is_array($rawOs['frames'] ?? null) ? $rawOs['frames'] : [];
        $safeFrames = [];
        foreach (array_slice($rawFrames, 0, 8) as $idx => $fr) {
            if (!is_array($fr)) continue;
            $cap = sanitizeStringInput($fr['caption'] ?? '', 80);
            $pUrl = trim((string)($fr['photoUrl'] ?? ''));
            if ($pUrl !== '') {
                $isServerMedia = preg_match('/^\/uploads\/media\/[a-f0-9]{16}\/med_[a-f0-9]{16}\.(webp|jpg|png)$/', $pUrl) === 1;
                $isSvgData = str_starts_with($pUrl, 'data:image/svg+xml');
                if (!$isServerMedia && !$isSvgData && !isSafeImageDataUrl($pUrl)) {
                    $onError(400, 'Invalid Our Song photo URL', 'invalid_oursong_photo');
                }
            }
            $safeFrames[] = [
                'id' => preg_replace('/[^a-zA-Z0-9_-]/', '', (string)($fr['id'] ?? ('f_' . ($idx + 1)))),
                'caption' => $cap !== '' ? $cap : ('Frame #' . ($idx + 1)),
                'photoUrl' => $pUrl,
            ];
        }
        if (count($safeFrames) < 2) {
            $onError(400, 'Our Song requires at least 2 frames', 'invalid_oursong_frames');
        }
        $dedicationNote = sanitizeStringInput($rawOs['dedicationNote'] ?? 'My favourite melody.', 500);
        if (mb_strlen($dedicationNote, 'UTF-8') < 5) {
            $onError(400, 'Dedication note must be at least 5 characters', 'invalid_oursong_dedication');
        }
        $allowedTracks = ['warm-vinyl', 'soft-piano', 'silent'];
        $musicTrack = (string)($rawOs['musicTrack'] ?? 'warm-vinyl');
        if (!in_array($musicTrack, $allowedTracks, true)) $musicTrack = 'warm-vinyl';
        $clean['m'] = mb_substr($dedicationNote, 0, 400, 'UTF-8');
        $clean['oursong'] = [
            'songTitle' => $songTitle,
            'theme' => $osTheme,
            'frames' => $safeFrames,
            'dedicationNote' => $dedicationNote,
            'musicTrack' => $musicTrack,
        ];
    }

    if ($tplKey === 'nightoflights') {
        $rawNol = is_array($data['nightoflights'] ?? null) ? $data['nightoflights'] : [];
        $allowedThemes = ['indigo', 'royal', 'crimson'];
        $nolTheme = (string)($rawNol['theme'] ?? 'indigo');
        if (!in_array($nolTheme, $allowedThemes, true)) $nolTheme = 'indigo';
        $greetingLine = sanitizeStringInput($rawNol['greetingLine'] ?? 'Lights are brighter with you.', 200);
        $favoriteMithai = sanitizeStringInput($rawNol['favoriteMithai'] ?? 'Kaju Katli', 80);
        $letterBody = sanitizeStringInput($rawNol['letterBody'] ?? 'Happy Diwali!', 800);
        if (mb_strlen($letterBody, 'UTF-8') < 5) {
            $onError(400, 'Diwali wish letter must be at least 5 characters', 'invalid_nightoflights_letter');
        }
        $allowedTracks = ['festive-sitar', 'soft-piano', 'silent'];
        $musicTrack = (string)($rawNol['musicTrack'] ?? 'festive-sitar');
        if (!in_array($musicTrack, $allowedTracks, true)) $musicTrack = 'festive-sitar';
        $clean['m'] = mb_substr($letterBody, 0, 400, 'UTF-8');
        $clean['nightoflights'] = [
            'theme' => $nolTheme,
            'greetingLine' => $greetingLine,
            'favoriteMithai' => $favoriteMithai,
            'letterBody' => $letterBody,
            'musicTrack' => $musicTrack,
        ];
    }

    if ($tplKey === 'dilsebook') {
        $rawDsb = is_array($data['dilsebook'] ?? null) ? $data['dilsebook'] : [];
        $allowedThemes = ['crimson', 'royal', 'marigold'];
        $dsbTheme = (string)($rawDsb['theme'] ?? 'crimson');
        if (!in_array($dsbTheme, $allowedThemes, true)) $dsbTheme = 'crimson';
        $originCity = sanitizeStringInput($rawDsb['originCity'] ?? 'Jaipur', 40);
        $headline = sanitizeStringInput($rawDsb['headline'] ?? 'Two Strangers Share One Umbrella, Still Talking Years Later', 140);
        $dedicationNote = sanitizeStringInput($rawDsb['dedicationNote'] ?? 'Every page is a reminder of us.', 600);
        if (mb_strlen($dedicationNote, 'UTF-8') < 5) {
            $onError(400, 'Dedication note must be at least 5 characters', 'invalid_dilsebook_dedication');
        }
        $rawSongs = is_array($rawDsb['songs'] ?? null) ? $rawDsb['songs'] : [];
        $songs = [];
        foreach (array_slice($rawSongs, 0, 5) as $s) {
            $sv = sanitizeStringInput($s, 100);
            if ($sv !== '') $songs[] = $sv;
        }
        if (count($songs) === 0) {
            $songs = ['Tum Se Hi — 2 AM Drive Mix'];
        }
        $rawChats = is_array($rawDsb['chats'] ?? null) ? $rawDsb['chats'] : [];
        $chats = [];
        foreach (array_slice($rawChats, 0, 5) as $c) {
            $cv = sanitizeStringInput($c, 160);
            if ($cv !== '') $chats[] = $cv;
        }
        if (count($chats) === 0) {
            $chats = ['02:14 AM: Still awake thinking of you.'];
        }
        $allowedTracks = ['vintage-vinyl', 'soft-piano', 'silent'];
        $musicTrack = (string)($rawDsb['musicTrack'] ?? 'vintage-vinyl');
        if (!in_array($musicTrack, $allowedTracks, true)) $musicTrack = 'vintage-vinyl';
        $clean['m'] = mb_substr($dedicationNote, 0, 400, 'UTF-8');
        $photos = $rawDsb['photos'] ?? [];
        if (!is_array($photos) || count($photos) > 4) {
            $onError(400, 'Choose up to four book photos.', 'invalid_dilsebook_photos');
        }
        foreach ($photos as $photo) {
            if (!isSafeImageDataUrl($photo)) {
                $onError(400, 'Invalid book photo.', 'invalid_dilsebook_photo');
            }
        }
        $clean['dilsebook'] = [
            'photos' => array_values($photos),
            'theme' => $dsbTheme,
            'originCity' => $originCity !== '' ? $originCity : 'Jaipur',
            'headline' => $headline !== '' ? $headline : 'A Love Story in 12 Pages',
            'songs' => $songs,
            'chats' => $chats,
            'dedicationNote' => $dedicationNote,
            'musicTrack' => $musicTrack,
        ];
    }

    if ($tplKey === 'museum3d') {
        $rawM3 = is_array($data['museum3d'] ?? null) ? $data['museum3d'] : [];
        $allowedThemes = ['ivory', 'obsidian', 'rose'];
        $m3Theme = (string)($rawM3['theme'] ?? 'ivory');
        if (!in_array($m3Theme, $allowedThemes, true)) $m3Theme = 'ivory';
        $welcomeLine = sanitizeStringInput($rawM3['welcomeLine'] ?? 'Every wing holds a moment we never want to forget.', 180);
        $letterBody = sanitizeStringInput($rawM3['letterBody'] ?? 'Thank you for being my favourite exhibition.', 800);
        if (mb_strlen($letterBody, 'UTF-8') < 5) {
            $onError(400, 'Curator letter must be at least 5 characters', 'invalid_museum3d_letter');
        }
        $rawFloors = is_array($rawM3['floors'] ?? null) ? $rawM3['floors'] : [];
        $floors = [];
        foreach (array_slice($rawFloors, 0, 5) as $idx => $fl) {
            if (!is_array($fl)) continue;
            $lbl = sanitizeStringInput($fl['label'] ?? ('Floor ' . ($idx + 1)), 50);
            $cap = sanitizeStringInput($fl['caption'] ?? '', 220);
            $floors[] = [
                'id' => sanitizeStringInput($fl['id'] ?? ('L' . ($idx + 1)), 12),
                'label' => $lbl !== '' ? $lbl : ('L' . ($idx + 1)),
                'caption' => $cap !== '' ? $cap : 'A treasured memory.',
            ];
        }
        if (count($floors) === 0) {
            $floors = [['id' => 'L1', 'label' => 'L1 · How We Began', 'caption' => 'Where it all started.']];
        }
        $allowedDances = ['sway', 'twirl', 'bhangra', 'heart'];
        $defaultDance = (string)($rawM3['defaultDance'] ?? 'sway');
        if (!in_array($defaultDance, $allowedDances, true)) $defaultDance = 'sway';
        $allowedTracks = ['museum-waltz', 'soft-piano', 'silent'];
        $musicTrack = (string)($rawM3['musicTrack'] ?? 'museum-waltz');
        if (!in_array($musicTrack, $allowedTracks, true)) $musicTrack = 'museum-waltz';
        $clean['m'] = mb_substr($letterBody, 0, 400, 'UTF-8');
        $clean['museum3d'] = [
            'theme' => $m3Theme,
            'welcomeLine' => $welcomeLine,
            'floors' => $floors,
            'defaultDance' => $defaultDance,
            'letterBody' => $letterBody,
            'musicTrack' => $musicTrack,
        ];
    }

    if ($tplKey === 'christmas3d') {
        $rawC3 = is_array($data['christmas3d'] ?? null) ? $data['christmas3d'] : [];
        $allowedThemes = ['snowfall', 'evergreen', 'midnight', 'candycane'];
        $c3Theme = (string)($rawC3['theme'] ?? 'snowfall');
        if (!in_array($c3Theme, $allowedThemes, true)) $c3Theme = 'snowfall';
        $introLine = sanitizeStringInput($rawC3['introLine'] ?? 'A snowy little wonderland built just for your December.', 200);
        $letterBody = sanitizeStringInput($rawC3['letterBody'] ?? 'Merry Christmas!', 800);
        if (mb_strlen($letterBody, 'UTF-8') < 5) {
            $onError(400, 'Christmas letter must be at least 5 characters', 'invalid_christmas3d_letter');
        }
        $rawStops = is_array($rawC3['stops'] ?? null) ? $rawC3['stops'] : [];
        $stops = [];
        foreach (array_slice($rawStops, 0, 4) as $s) {
            $sv = sanitizeStringInput($s, 100);
            if ($sv !== '') $stops[] = $sv;
        }
        if (count($stops) === 0) {
            $stops = ['North Pole Station · Hot Cocoa'];
        }
        $allowedTracks = ['jingle-bells', 'soft-piano', 'silent'];
        $musicTrack = (string)($rawC3['musicTrack'] ?? 'jingle-bells');
        if (!in_array($musicTrack, $allowedTracks, true)) $musicTrack = 'jingle-bells';
        $clean['m'] = mb_substr($letterBody, 0, 400, 'UTF-8');
        $clean['christmas3d'] = [
            'theme' => $c3Theme,
            'introLine' => $introLine,
            'stops' => $stops,
            'letterBody' => $letterBody,
            'musicTrack' => $musicTrack,
        ];
    }

    if ($tplKey === 'newyear3d') {
        $rawN3 = is_array($data['newyear3d'] ?? null) ? $data['newyear3d'] : [];
        $allowedThemes = ['midnight', 'champagne', 'aurora'];
        $n3Theme = (string)($rawN3['theme'] ?? 'midnight');
        if (!in_array($n3Theme, $allowedThemes, true)) $n3Theme = 'midnight';
        $year = preg_replace('/[^0-9]/', '', (string)($rawN3['year'] ?? '2027'));
        if (strlen($year) !== 4) $year = '2027';
        $introLine = sanitizeStringInput($rawN3['introLine'] ?? 'Step onto our private midnight rooftop for 2027.', 200);
        $wishPrompt = sanitizeStringInput($rawN3['wishPrompt'] ?? 'More laughter, bold dreams & nights under city lights together.', 180);
        $letterBody = sanitizeStringInput($rawN3['letterBody'] ?? 'Happy New Year 2027!', 800);
        if (mb_strlen($letterBody, 'UTF-8') < 5) {
            $onError(400, 'New Year letter must be at least 5 characters', 'invalid_newyear3d_letter');
        }
        $rawMems = is_array($rawN3['memories'] ?? null) ? $rawN3['memories'] : [];
        $memories = [];
        foreach (array_slice($rawMems, 0, 3) as $mm) {
            $mv = sanitizeStringInput($mm, 140);
            if ($mv !== '') $memories[] = $mv;
        }
        if (count($memories) === 0) {
            $memories = ['Cheers to every memory we made this year'];
        }
        $allowedTracks = ['celebration', 'soft-piano', 'silent'];
        $musicTrack = (string)($rawN3['musicTrack'] ?? 'celebration');
        if (!in_array($musicTrack, $allowedTracks, true)) $musicTrack = 'celebration';
        $clean['m'] = mb_substr($letterBody, 0, 400, 'UTF-8');
        $clean['newyear3d'] = [
            'theme' => $n3Theme,
            'year' => $year,
            'introLine' => $introLine,
            'memories' => $memories,
            'wishPrompt' => $wishPrompt,
            'letterBody' => $letterBody,
            'musicTrack' => $musicTrack,
        ];
    }

    if ($tplKey === 'dreamybday') {
        $rawD3 = is_array($data['dreamybday'] ?? null) ? $data['dreamybday'] : [];
        $allowedThemes = ['blush', 'lavender', 'midnight'];
        $d3Theme = (string)($rawD3['theme'] ?? 'blush');
        if (!in_array($d3Theme, $allowedThemes, true)) $d3Theme = 'blush';
        $age = sanitizeStringInput($rawD3['age'] ?? '22', 10);
        $heroCaption = sanitizeStringInput($rawD3['heroCaption'] ?? 'my favourite person', 48);
        $unlockPin = preg_replace('/\D+/', '', (string)($rawD3['unlockPin'] ?? '1402'));
        $unlockPin = substr($unlockPin !== '' ? $unlockPin : '1402', 0, 4);
        $stickyNote1 = sanitizeStringInput($rawD3['stickyNote1'] ?? "you're glowing.", 40);
        $stickyNote2 = sanitizeStringInput($rawD3['stickyNote2'] ?? 'make a wish.', 40);
        $letterBody = sanitizeStringInput($rawD3['letterBody'] ?? 'Happy Birthday!', 800);
        if (mb_strlen($letterBody, 'UTF-8') < 5) {
            $onError(400, 'Birthday letter must be at least 5 characters', 'invalid_dreamybday_letter');
        }
        $photos = [];
        foreach (array_slice(is_array($rawD3['photos'] ?? null) ? $rawD3['photos'] : [], 0, 6) as $idx => $ph) {
            if (!is_array($ph)) continue;
            $url = trim((string)($ph['url'] ?? ''));
            if ($url !== '' && !isSafeImageDataUrl($url) && preg_match('/^\/uploads\/media\/[a-f0-9]{16}\/med_[a-f0-9]{16}\.(webp|jpg|png)$/', $url) !== 1) {
                $onError(400, 'Invalid Dreamy Birthday photo URL', 'invalid_dreamybday_photo');
            }
            $photos[] = [
                'id' => sanitizeStringInput($ph['id'] ?? ('p' . ($idx + 1)), 12),
                'url' => $url,
                'caption' => sanitizeStringInput($ph['caption'] ?? 'A favourite memory', 80),
            ];
        }
        $capsules = [];
        foreach (array_slice(is_array($rawD3['capsules'] ?? null) ? $rawD3['capsules'] : [], 0, 6) as $cap) {
            $cv = sanitizeStringInput($cap, 140);
            if ($cv !== '') $capsules[] = $cv;
        }
        $wishes = [];
        foreach (array_slice(is_array($rawD3['wishes'] ?? null) ? $rawD3['wishes'] : [], 0, 5) as $w) {
            $wv = sanitizeStringInput($w, 120);
            if ($wv !== '') $wishes[] = $wv;
        }
        if (count($wishes) === 0) $wishes = ['You light up every room.'];
        $coupons = [];
        foreach (array_slice(is_array($rawD3['coupons'] ?? null) ? $rawD3['coupons'] : [], 0, 5) as $c) {
            $cv = sanitizeStringInput($c, 120);
            if ($cv !== '') $coupons[] = $cv;
        }
        if (count($coupons) === 0) $coupons = ['1× Dessert Date'];
        $allowedTracks = ['birthday-musicbox', 'soft-piano', 'silent'];
        $musicTrack = (string)($rawD3['musicTrack'] ?? 'birthday-musicbox');
        if (!in_array($musicTrack, $allowedTracks, true)) $musicTrack = 'birthday-musicbox';
        $clean['m'] = mb_substr($letterBody, 0, 400, 'UTF-8');
        $clean['dreamybday'] = [
            'age' => $age,
            'theme' => $d3Theme,
            'heroCaption' => $heroCaption,
            'unlockPin' => $unlockPin,
            'stickyNote1' => $stickyNote1,
            'stickyNote2' => $stickyNote2,
            'letterBody' => $letterBody,
            'photos' => $photos,
            'capsules' => $capsules,
            'wishes' => $wishes,
            'coupons' => $coupons,
            'musicTrack' => $musicTrack,
        ];
    }

    if ($tplKey === 'album3d') {
        $rawA3 = is_array($data['album3d'] ?? null) ? $data['album3d'] : [];
        $allowedThemes = ['linen', 'velvet', 'cream'];
        $a3Theme = (string)($rawA3['theme'] ?? 'linen');
        if (!in_array($a3Theme, $allowedThemes, true)) $a3Theme = 'linen';
        $albumTitle = sanitizeStringInput($rawA3['albumTitle'] ?? 'Our Story in Pages', 80);
        $letterBody = sanitizeStringInput($rawA3['letterBody'] ?? 'Thank you for turning ordinary days into keepsakes.', 800);
        if (mb_strlen($letterBody, 'UTF-8') < 5) {
            $onError(400, 'Closing letter must be at least 5 characters', 'invalid_album3d_letter');
        }
        $chapters = [];
        foreach (array_slice(is_array($rawA3['chapters'] ?? null) ? $rawA3['chapters'] : [], 0, 5) as $idx => $ch) {
            if (!is_array($ch)) continue;
            $chapters[] = [
                'id' => sanitizeStringInput($ch['id'] ?? ('c' . ($idx + 1)), 12),
                'title' => sanitizeStringInput($ch['title'] ?? ('Chapter ' . ($idx + 1)), 60),
                'dateLabel' => sanitizeStringInput($ch['dateLabel'] ?? ('Chapter 0' . ($idx + 1)), 30),
                'note' => sanitizeStringInput($ch['note'] ?? 'A treasured page.', 240),
            ];
        }
        if (count($chapters) === 0) {
            $chapters = [['id' => 'c1', 'title' => 'How We Began', 'dateLabel' => 'Chapter 01', 'note' => 'Where our story started.']];
        }
        $allowedTracks = ['slow-bloom', 'soft-piano', 'silent'];
        $musicTrack = (string)($rawA3['musicTrack'] ?? 'slow-bloom');
        if (!in_array($musicTrack, $allowedTracks, true)) $musicTrack = 'slow-bloom';
        $clean['m'] = mb_substr($letterBody, 0, 400, 'UTF-8');
        $clean['album3d'] = [
            'theme' => $a3Theme,
            'albumTitle' => $albumTitle !== '' ? $albumTitle : 'Our Story in Pages',
            'chapters' => $chapters,
            'letterBody' => $letterBody,
            'musicTrack' => $musicTrack,
        ];
    }

    if ($tplKey === 'myhero') {
        $rawMh = is_array($data['myhero'] ?? null) ? $data['myhero'] : [];
        $allowedThemes = ['rooftop', 'gold', 'midnight'];
        $mhTheme = (string)($rawMh['theme'] ?? 'rooftop');
        if (!in_array($mhTheme, $allowedThemes, true)) $mhTheme = 'rooftop';
        $awardTitle = sanitizeStringInput($rawMh['awardTitle'] ?? 'My Hero, Always', 60);
        $awardLine = sanitizeStringInput($rawMh['awardLine'] ?? 'Presented for showing up with warmth and quiet strength.', 180);
        $skyMessage = sanitizeStringInput($rawMh['skyMessage'] ?? 'THANK YOU FOR BEING MY HERO', 80);
        $letterBody = sanitizeStringInput($rawMh['letterBody'] ?? 'Thank you for being my rock.', 800);
        if (mb_strlen($letterBody, 'UTF-8') < 5) {
            $onError(400, 'Tribute speech must be at least 5 characters', 'invalid_myhero_letter');
        }
        $medals = [];
        foreach (array_slice(is_array($rawMh['medals'] ?? null) ? $rawMh['medals'] : [], 0, 4) as $idx => $md) {
            if (!is_array($md)) continue;
            $medals[] = [
                'id' => sanitizeStringInput($md['id'] ?? ('m' . ($idx + 1)), 12),
                'title' => sanitizeStringInput($md['title'] ?? ('Medal ' . ($idx + 1)), 40),
                'detail' => sanitizeStringInput($md['detail'] ?? 'Always showing up.', 150),
            ];
        }
        if (count($medals) === 0) {
            $medals = [['id' => 'm1', 'title' => 'Calm in Chaos', 'detail' => 'Always steady.']];
        }
        $allowedTracks = ['hero-anthem', 'soft-piano', 'silent'];
        $musicTrack = (string)($rawMh['musicTrack'] ?? 'hero-anthem');
        if (!in_array($musicTrack, $allowedTracks, true)) $musicTrack = 'hero-anthem';
        $clean['m'] = mb_substr($letterBody, 0, 400, 'UTF-8');
        $clean['myhero'] = [
            'theme' => $mhTheme,
            'awardTitle' => $awardTitle !== '' ? $awardTitle : 'My Hero, Always',
            'awardLine' => $awardLine,
            'medals' => $medals,
            'skyMessage' => $skyMessage,
            'letterBody' => $letterBody,
            'musicTrack' => $musicTrack,
        ];
    }

    if (in_array($tplKey,['sorry','bday'],true) && ($data[$tplKey]['kind']??null)===$tplKey) {
        require_once __DIR__.'/special_gifts.php';
        $clean[$tplKey]=sanitizeSpecialGift($data[$tplKey],$tplKey,$onError);
    }
    if ($tplKey === 'nystory' && isset($data['nystory'])) {
        if (!is_array($data['nystory'])) {
            $onError(400, 'Invalid New Year gift', 'invalid_new_year');
        }
        require_once __DIR__.'/special_gifts.php';
        $clean['nystory'] = sanitizeNewYearStory($data['nystory'], $onError);
    }
    if ($tplKey === 'thanks' && isset($data['thanks'])) {
        $khat = $data['thanks'];
        if (!is_array($khat)) {
            $onError(400, 'Invalid khat', 'invalid_khat');
        }
        $note = [];
        $year = (int)($khat['year'] ?? 0);
        $note['year'] = $year >= 2026 && $year <= 2100 ? $year : (int)gmdate('Y') + 1;
        foreach (['title'=>40, 'to'=>24, 'from'=>30, 'relation'=>32, 'letter'=>900, 'clue'=>60,
                  'lemon'=>120, 'headline'=>140, 'memory'=>160, 'closing'=>400, 'final'=>300] as $key=>$limit) {
            $note[$key] = sanitizeStringInput($khat[$key] ?? '', $limit);
        }
        foreach (['tape','lock','blanket'] as $key) {
            $note[$key] = !empty($khat[$key]);
        }
        $note['pin'] = $note['lock'] ? sanitizeStringInput($khat['pin'] ?? '', 5) : '3112';
        if (!preg_match('/^[0-9]{4}$/D', $note['pin'])) {
            $onError(400, 'Choose four digits', 'invalid_khat_pin');
        }
        foreach (['secrets'=>6,'wishes'=>5] as $key=>$count) {
            for ($i=0; $i<$count; $i++) {
                $note[$key][] = sanitizeStringInput($khat[$key][$i] ?? '', $count === 6 ? 120 : 80);
            }
        }
        $note['photos'] = [];
        foreach (array_slice((array)($khat['photos'] ?? []), 0, 6) as $photo) {
            if (!isSafeGiftPhoto($photo, 250000)) {
                $onError(400, 'Invalid khat photo', 'invalid_khat_photo');
            }
            $note['photos'][] = $photo;
        }
        $clean['thanks'] = $note;
    }
    return $clean;
}
