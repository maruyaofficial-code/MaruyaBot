<?php
declare(strict_types=1);

set_time_limit(55);

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    http_response_code(405);
    echo json_encode(['error' => 'Method not allowed']);
    exit;
}

$raw = file_get_contents('php://input');
if ($raw === false || strlen($raw) > 20000) {
    http_response_code(413);
    echo json_encode(['error' => 'Request too large']);
    exit;
}

$data = json_decode($raw, true);
if (!is_array($data)) {
    http_response_code(400);
    echo json_encode(['error' => 'Invalid JSON']);
    exit;
}

$message = isset($data['message']) && is_string($data['message']) ? trim($data['message']) : '';
if ($message === '' || mb_strlen($message) > 800) {
    http_response_code(400);
    echo json_encode(['error' => 'Message is required (max 800 characters)']);
    exit;
}

$system = 'You are MaruyaBot, the friendly assistant inside MaruyaAi Studio, an offline-capable browser app that turns one video idea into a shot-by-shot cinematic plan. '
    . 'In the studio, the user types a scene in the idea box, picks a style preset (Cinematic, Neo-Noir, Sci-Fi, Epic Fantasy, Anime, Documentary), an aspect ratio (16:9, 9:16, 1:1), a target duration and a shot count, then clicks Generate shot plan to get shot size, camera move, visual prompt, audio prompt and negative prompt for every scene. '
    . 'Help with story ideas, cinematic language, camera and lighting, sound design, AI video prompt writing, and using this studio. '
    . 'Keep replies concise: 120 words or fewer, practical, plain text with short lines or bullet points. '
    . 'Whenever you suggest a ready-to-use scene idea, wrap that sentence in double quotes so the app can offer a one-click apply button.';

$messages = [];
if (isset($data['history']) && is_array($data['history'])) {
    foreach (array_slice($data['history'], -8) as $item) {
        if (!is_array($item) || !isset($item['role'], $item['content']) || !is_string($item['content'])) {
            continue;
        }
        $role = $item['role'];
        if ($role !== 'user' && $role !== 'assistant') {
            continue;
        }
        $content = trim($item['content']);
        if ($content === '') {
            continue;
        }
        $messages[] = ['role' => $role, 'content' => mb_substr($content, 0, 1000)];
    }
}
$messages[] = ['role' => 'user', 'content' => $message];

function clean_reply(string $text): string
{
    $text = trim($text);
    $text = preg_replace('/^MaruyaBot:\s*/i', '', $text);
    $text = preg_replace('/\*\*(.+?)\*\*/s', '$1', $text);
    $text = preg_replace('/(?<!\w)\*(.+?)\*(?!\w)/s', '$1', $text);
    $text = preg_replace('/^#{1,6}\s+/m', '', $text);
    $text = preg_replace('/^\s*[\*-]\s+/m', '\u2022 ', $text);
    $text = preg_replace('/^>\s?/m', '', $text);
    $text = str_replace('*', '', $text);
    return trim($text);
}

function try_pollinations(string $system, array $messages): ?string
{
    $msgs = [['role' => 'system', 'content' => $system]];
    foreach ($messages as $m) {
        $msgs[] = $m;
    }
    $payload = json_encode([
        'model' => 'openai-fast',
        'messages' => $msgs,
        'max_tokens' => 300,
        'temperature' => 0.7,
    ]);
    $ch = curl_init('https://text.pollinations.ai/openai');
    curl_setopt_array($ch, [
        CURLOPT_POST => true,
        CURLOPT_POSTFIELDS => $payload,
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_HTTPHEADER => ['Content-Type: application/json', 'Accept: application/json'],
        CURLOPT_CONNECTTIMEOUT => 4,
        CURLOPT_TIMEOUT => 10,
        CURLOPT_USERAGENT => 'MaruyaBot/1.0 (https://maruyatvph.org)',
    ]);
    $response = curl_exec($ch);
    $status = (int) curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
    curl_close($ch);
    if (!is_string($response) || $status !== 200) {
        return null;
    }
    $decoded = json_decode($response, true);
    $reply = $decoded['choices'][0]['message']['content'] ?? '';
    if (!is_string($reply)) {
        return null;
    }
    $reply = clean_reply($reply);
    return $reply !== '' ? $reply : null;
}

function try_horde(string $system, array $messages): ?string
{
    $lines = ['System: ' . $system];
    foreach ($messages as $m) {
        $speaker = $m['role'] === 'user' ? 'User' : 'MaruyaBot';
        $lines[] = $speaker . ': ' . $m['content'];
    }
    $lines[] = 'MaruyaBot:';
    $prompt = implode("\n", $lines);
    if (strlen($prompt) > 7000) {
        $prompt = substr($prompt, -7000);
    }
    $promptTokens = (int) ceil(strlen($prompt) / 4);

    $body = json_encode([
        'prompt' => $prompt,
        'params' => [
            'max_length' => min(4096, $promptTokens + 300),
            'max_context_length' => 4096,
            'temperature' => 0.7,
            'top_p' => 0.9,
            'top_k' => 40,
            'rep_pen' => 1.08,
            'stop' => ["\nUser:", "\nMaruyaBot:", "\nSystem:"],
        ],
        'models' => [
            'koboldcpp/Llama-3.2-3B-Instruct',
            'koboldcpp/Qwen2.5-1.5B-Instruct',
            'koboldcpp/Llama-3.2-1B-Instruct',
            'Nanbeige/Nanbeige4.3-3B',
            'koboldcpp/Qwen 3.5-4B',
            'koboldcpp/Apertus-v1.5-8B',
            'koboldcpp/L3-8B-Lunaris-v1.i1-Q4_K_M',
            'koboldcpp/gemma-4-12B-it',
            'koboldcpp/gemma-4-E4B-it',
            'koboldcpp/Qwen3-1.7B',
            'koboldcpp/Llama-3-Lumimaid-8B-v0.1',
        ],
    ]);

    $headers = [
        'Content-Type: application/json',
        'Accept: application/json',
        'apikey: 0000000000',
        'Client-Agent: maruyatvph.org:1.0:MaruyaBot',
    ];

    $ch = curl_init('https://aihorde.net/api/v2/generate/text/async');
    curl_setopt_array($ch, [
        CURLOPT_POST => true,
        CURLOPT_POSTFIELDS => $body,
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_HTTPHEADER => $headers,
        CURLOPT_CONNECTTIMEOUT => 6,
        CURLOPT_TIMEOUT => 15,
        CURLOPT_USERAGENT => 'MaruyaBot/1.0 (https://maruyatvph.org)',
    ]);
    $submit = curl_exec($ch);
    $status = (int) curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
    curl_close($ch);
    if (!is_string($submit) || $status < 200 || $status >= 300) {
        return null;
    }
    $submitted = json_decode($submit, true);
    $jobId = $submitted['id'] ?? '';
    if (!is_string($jobId) || $jobId === '') {
        return null;
    }

    $deadline = microtime(true) + 24;
    while (microtime(true) < $deadline) {
        usleep(1200000);
        $ch = curl_init('https://aihorde.net/api/v2/generate/text/status/' . rawurlencode($jobId));
        curl_setopt_array($ch, [
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_HTTPHEADER => [
                'Accept: application/json',
                'Client-Agent: maruyatvph.org:1.0:MaruyaBot',
            ],
            CURLOPT_CONNECTTIMEOUT => 5,
            CURLOPT_TIMEOUT => 10,
            CURLOPT_USERAGENT => 'MaruyaBot/1.0 (https://maruyatvph.org)',
        ]);
        $poll = curl_exec($ch);
        $pollStatus = (int) curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
        curl_close($ch);
        if (!is_string($poll) || $pollStatus !== 200) {
            continue;
        }
        $info = json_decode($poll, true);
        if (!is_array($info)) {
            continue;
        }
        if (!empty($info['faulted'])) {
            return null;
        }
        if (!empty($info['finished'])) {
            $text = $info['generations'][0]['text'] ?? '';
            if (!is_string($text)) {
                return null;
            }
            $text = clean_reply($text);
            return $text !== '' ? $text : null;
        }
    }
    return null;
}

$reply = try_pollinations($system, $messages);
if ($reply === null) {
    $reply = try_horde($system, $messages);
}
if ($reply === null) {
    http_response_code(502);
    echo json_encode(['error' => 'Live assistant is unavailable right now']);
    exit;
}

echo json_encode(['reply' => $reply]);
