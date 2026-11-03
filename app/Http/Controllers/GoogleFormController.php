<?php

namespace App\Http\Controllers;

use Google\Client;
use Google\Service\Forms;
use Google\Service\Oauth2;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;

class GoogleFormController extends Controller
{
    private function client(): Client
    {
        $client = new Client();
        $clientId = trim((string) config('services.google.client_id'));
        $clientSecret = trim((string) config('services.google.client_secret'));
        $configuredRedirect = config('services.google.redirect');

        // หากไม่มี redirect_uri หรือเป็นโดเมนตัวอย่างเก่า (formguard.xyz) ให้ใช้ URL โฮสต์ปัจจุบันอัตโนมัติ
        if (empty($configuredRedirect) || str_contains($configuredRedirect, 'formguard.xyz')) {
            $redirectUri = url('/google/callback');
        } else {
            $redirectUri = $configuredRedirect;
        }

        $client->setClientId($clientId);
        $client->setClientSecret($clientSecret);
        $client->setRedirectUri($redirectUri);
        $client->setScopes([
            'https://www.googleapis.com/auth/forms.body.readonly',
            'https://www.googleapis.com/auth/userinfo.email',
            'https://www.googleapis.com/auth/userinfo.profile',
        ]);
        $client->setAccessType('offline');
        $client->setPrompt('select_account');

        return $client;
    }

    public function auth(Request $request)
    {
        $redirectTo = $request->query('redirect_to');
        if ($redirectTo && $this->isValidRedirectUrl($redirectTo)) {
            session(['google_redirect_to' => $redirectTo]);
        }

        if (!config('services.google.client_id') || !config('services.google.client_secret')) {
            return redirect(session('google_redirect_to', '/'))
                ->with('error', 'ยังไม่ได้ตั้งค่า GOOGLE_CLIENT_ID ในระบบ สามารถวางลิงก์ Google Form สาธารณะเพื่อนำเข้าได้โดยตรง');
        }

        $client = $this->client();

        return redirect($client->createAuthUrl());
    }

    public function callback(Request $request)
    {
        if ($request->has('error')) {
            return redirect(session('google_redirect_to', '/'))
                ->with('error', 'การเชื่อมต่อ Google ถูกยกเลิก');
        }

        $client = $this->client();
        $token = $client->fetchAccessTokenWithAuthCode($request->code);

        if (isset($token['error'])) {
            return redirect(session('google_redirect_to', '/'))
                ->with('error', 'เกิดข้อผิดพลาดในการเชื่อมต่อ Google');
        }

        session(['google_token' => $token]);

        $client->setAccessToken($token);
        $oauth2 = new Oauth2($client);
        $userInfo = $oauth2->userinfo->get();

        session([
            'google_user' => [
                'email' => $userInfo->getEmail(),
                'name' => $userInfo->getName(),
                'picture' => $userInfo->getPicture(),
            ],
        ]);

        $redirectTo = session('google_redirect_to', '/');
        session()->forget('google_redirect_to');

        return redirect($redirectTo)->with('success', 'เชื่อมต่อ Google สำเร็จ');
    }

    public function checkSession()
    {
        $token = session('google_token');
        $user = session('google_user');
        $isConfigured = !empty(config('services.google.client_id')) && !empty(config('services.google.client_secret'));
        $redirectUri = url('/google/callback');

        if (!$token || !$user) {
            return response()->json([
                'authenticated' => false,
                'user' => null,
                'configured' => $isConfigured,
                'redirect_uri' => $redirectUri,
            ]);
        }

        try {
            $client = $this->client();
            $client->setAccessToken($token);

            if ($client->isAccessTokenExpired()) {
                if (isset($token['refresh_token'])) {
                    $newToken = $client->fetchAccessTokenWithRefreshToken($token['refresh_token']);
                    session(['google_token' => $newToken]);
                } else {
                    $this->clearGoogleSession();

                    return response()->json([
                        'authenticated' => false,
                        'user' => null,
                        'configured' => $isConfigured,
                        'redirect_uri' => $redirectUri,
                    ]);
                }
            }

            return response()->json([
                'authenticated' => true,
                'user' => $user,
                'configured' => $isConfigured,
                'redirect_uri' => $redirectUri,
            ]);
        } catch (\Exception $e) {
            $this->clearGoogleSession();

            return response()->json([
                'authenticated' => false,
                'user' => null,
                'configured' => $isConfigured,
                'redirect_uri' => $redirectUri,
            ]);
        }
    }

    public function saveConfig(Request $request)
    {
        // จำกัดอักขระที่อนุญาต เพื่อกันการฝังบรรทัด/ตัวแปรอื่นลงในไฟล์ .env
        $validated = $request->validate([
            'client_id' => ['required', 'string', 'max:255', 'regex:/^[A-Za-z0-9._\-]+$/'],
            'client_secret' => ['required', 'string', 'max:255', 'regex:/^[A-Za-z0-9._\-]+$/'],
        ], [
            'client_id.regex' => 'Client ID มีอักขระที่ไม่ถูกต้อง',
            'client_secret.regex' => 'Client Secret มีอักขระที่ไม่ถูกต้อง',
        ]);

        $clientId = trim($validated['client_id']);
        $clientSecret = trim($validated['client_secret']);
        $redirectUri = url('/google/callback');

        $envPath = base_path('.env');
        if (file_exists($envPath)) {
            $content = file_get_contents($envPath);

            if (preg_match('/^GOOGLE_CLIENT_ID=/m', $content)) {
                $content = preg_replace('/^GOOGLE_CLIENT_ID=.*/m', "GOOGLE_CLIENT_ID={$clientId}", $content);
            } else {
                $content .= "\nGOOGLE_CLIENT_ID={$clientId}";
            }

            if (preg_match('/^GOOGLE_CLIENT_SECRET=/m', $content)) {
                $content = preg_replace('/^GOOGLE_CLIENT_SECRET=.*/m', "GOOGLE_CLIENT_SECRET={$clientSecret}", $content);
            } else {
                $content .= "\nGOOGLE_CLIENT_SECRET={$clientSecret}";
            }

            if (preg_match('/^GOOGLE_REDIRECT_URI=/m', $content)) {
                $content = preg_replace('/^GOOGLE_REDIRECT_URI=.*/m', "GOOGLE_REDIRECT_URI={$redirectUri}", $content);
            } else {
                $content .= "\nGOOGLE_REDIRECT_URI={$redirectUri}";
            }

            file_put_contents($envPath, $content);
            \Illuminate\Support\Facades\Artisan::call('config:clear');
        }

        config([
            'services.google.client_id' => $clientId,
            'services.google.client_secret' => $clientSecret,
            'services.google.redirect' => $redirectUri,
        ]);

        return response()->json([
            'success' => true,
            'message' => 'บันทึกการตั้งค่า Google OAuth เรียบร้อยแล้ว',
            'auth_url' => url('/google/auth'),
        ]);
    }

    public function logout()
    {
        $this->clearGoogleSession();

        return response()->json([
            'success' => true,
            'message' => 'ออกจากระบบ Google สำเร็จ',
        ]);
    }

    public function import(Request $request)
    {
        $rawInput = trim((string) ($request->query('url') ?? $request->input('url') ?? $request->input('input') ?? ''));

        if ($rawInput === '') {
            return response()->json([
                'error' => 'กรุณาวางลิงก์ Google Form หรือรหัสแบบฟอร์ม',
            ], 422);
        }

        return $this->processFormImport($rawInput);
    }

    public function getForm($formId = null)
    {
        $rawInput = trim((string) (request()->query('url') ?? request()->input('url') ?? $formId ?? ''));

        if ($rawInput === '' || $rawInput === 'import') {
            return response()->json([
                'error' => 'กรุณาวางลิงก์ Google Form หรือรหัสแบบฟอร์ม',
            ], 422);
        }

        return $this->processFormImport($rawInput);
    }

    private function processFormImport(string $rawInput)
    {
        $resolved = $this->resolveFormTarget($rawInput);

        if (!$resolved) {
            return response()->json([
                'error' => 'รูปแบบลิงก์หรือรหัส Google Form ไม่ถูกต้อง กรุณาตรวจสอบอีกครั้ง',
            ], 422);
        }

        // 1. หากมี Form ID ปกติ และผู้ใช้ล็อกอิน Google OAuth อยู่ ลองดึงผ่าน Google Forms API ก่อนเพื่อเอาเฉลยครบถ้วน
        if (!empty($resolved['api_form_id']) && session('google_token')) {
            $apiResult = $this->tryFetchViaGoogleApi($resolved['api_form_id']);
            if ($apiResult !== null) {
                return response()->json($apiResult);
            }
        }

        // 2. ดึงข้อมูลจากหน้าเว็บสาธารณะของ Google Form โดยตรง (ไม่ต้องล็อกอิน Google OAuth)
        try {
            $html = $this->fetchPublicFormHtml($resolved['public_url']);

            if ($html === null) {
                return response()->json([
                    'error' => 'ไม่สามารถเปิดลิงก์ Google Form นี้ได้ กรุณาตรวจสอบลิงก์หรือการเชื่อมต่ออินเทอร์เน็ต',
                ], 400);
            }

            // กรณีลิงก์สั้น forms.gle มีลิงก์ไปยัง docs.google.com/forms อยู่ในเนื้อหา HTML หรือรีไดเรกต์ไปที่ /edit
            if (!str_contains($html, 'FB_PUBLIC_LOAD_DATA_')) {
                if (preg_match('/https:\/\/docs\.google\.com\/forms\/[^\s"\'<>]+/i', $html, $docMatch)) {
                    $nestedTarget = $this->resolveFormTarget(html_entity_decode($docMatch[0], ENT_QUOTES | ENT_HTML5, 'UTF-8'));
                    if ($nestedTarget && $nestedTarget['public_url'] !== $resolved['public_url']) {
                        $html2 = $this->fetchPublicFormHtml($nestedTarget['public_url']);
                        if ($html2 !== null) {
                            $html = $html2;
                        }
                    }
                }
            }

            $parsed = $this->parsePublicFormHtml($html);

            if (!$parsed || empty($parsed['questions'])) {
                if (str_contains($html, 'accounts.google.com/ServiceLogin') && !str_contains($html, 'FB_PUBLIC_LOAD_DATA_')) {
                    return response()->json([
                        'error' => 'แบบฟอร์มนี้จำกัดสิทธิ์การเข้าถึง กรุณาเปิดการแชร์ของ Google Form เป็นสาธารณะ (ทุกคนที่มีลิงก์) หรือกดเชื่อมต่อบัญชี Google',
                    ], 403);
                }

                return response()->json([
                    'error' => 'ไม่พบข้อคำถามในแบบฟอร์มนี้ หรือแบบฟอร์มปิดรับคำตอบแล้ว',
                ], 422);
            }

            return response()->json($parsed);
        } catch (\Throwable $e) {
            \Illuminate\Support\Facades\Log::warning('Google Form import failed: ' . $e->getMessage(), ['exception' => $e]);

            $detail = config('app.debug') ? ': ' . $e->getMessage() : ' กรุณาตรวจสอบลิงก์แล้วลองใหม่อีกครั้ง';

            return response()->json([
                'error' => 'เกิดข้อผิดพลาดในการดึงข้อมูลจากลิงก์ Google Form' . $detail,
            ], 500);
        }
    }

    private function fetchPublicFormHtml(string $url): ?string
    {
        $response = Http::withHeaders([
            'User-Agent' => 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
            'Accept' => 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
            'Accept-Language' => 'th,en-US;q=0.9,en;q=0.8',
        ])
            ->timeout(25)
            ->withOptions([
                'allow_redirects' => [
                    'max' => 10,
                    'strict' => false,
                    'referer' => true,
                    'track_redirects' => true,
                ],
            ])
            ->get($url);

        if (!$response->successful()) {
            return null;
        }

        return $response->body();
    }

    /**
     * แปลงค่าที่ผู้ใช้กรอก (URL เต็ม, forms.gle, ลิงก์ edit, ลิงก์ viewform, หรือ Form ID)
     */
    private function resolveFormTarget(string $input): ?array
    {
        $trimmed = trim($input);

        // 1. ลิงก์สั้น forms.gle
        if (preg_match('/https?:\/\/forms\.gle\/[a-zA-Z0-9_-]+/i', $trimmed, $matches)) {
            return [
                'api_form_id' => null,
                'public_url' => $matches[0],
            ];
        }

        if (preg_match('/^forms\.gle\/[a-zA-Z0-9_-]+/i', $trimmed, $matches)) {
            return [
                'api_form_id' => null,
                'public_url' => 'https://' . $matches[0],
            ];
        }

        // 2. ลิงก์แบบ /forms/d/e/{publishedId}/...
        if (preg_match('/\/forms\/(?:u\/\d+\/)?d\/e\/([a-zA-Z0-9_-]{15,100})/i', $trimmed, $matches)) {
            $pubId = $matches[1];

            return [
                'api_form_id' => null,
                'public_url' => "https://docs.google.com/forms/d/e/{$pubId}/viewform",
            ];
        }

        // 3. ลิงก์แบบ /forms/d/{formId}/... (เช่น /edit หรือ /viewform)
        if (preg_match('/\/forms\/(?:u\/\d+\/)?d\/([a-zA-Z0-9_-]{15,100})/i', $trimmed, $matches)) {
            $formId = $matches[1];

            return [
                'api_form_id' => $formId,
                'public_url' => "https://docs.google.com/forms/d/{$formId}/viewform",
            ];
        }

        // 4. กรณีวางเฉพาะรหัส ID ล้วนๆ
        if (preg_match('/^[a-zA-Z0-9_-]{15,100}$/', $trimmed)) {
            if (str_starts_with($trimmed, '1FAIpQL')) {
                return [
                    'api_form_id' => null,
                    'public_url' => "https://docs.google.com/forms/d/e/{$trimmed}/viewform",
                ];
            }

            return [
                'api_form_id' => $trimmed,
                'public_url' => "https://docs.google.com/forms/d/{$trimmed}/viewform",
            ];
        }

        return null;
    }

    /**
     * พยายามดึงข้อมูลผ่าน Google Forms API (เมื่อเชื่อมต่อบัญชี Google OAuth ไว้)
     */
    private function tryFetchViaGoogleApi(string $formId): ?array
    {
        $token = session('google_token');
        if (!$token) {
            return null;
        }

        try {
            $client = $this->client();
            $client->setAccessToken($token);

            if ($client->isAccessTokenExpired()) {
                if (isset($token['refresh_token'])) {
                    $newToken = $client->fetchAccessTokenWithRefreshToken($token['refresh_token']);
                    session(['google_token' => $newToken]);
                    $client->setAccessToken($newToken);
                } else {
                    $this->clearGoogleSession();

                    return null;
                }
            }

            $service = new Forms($client);
            $form = $service->forms->get($formId);

            return $this->parseForm($form);
        } catch (\Throwable $e) {
            return null;
        }
    }

    /**
     * แกะข้อมูลคำถามจากตัวแปร FB_PUBLIC_LOAD_DATA_ ในหน้า HTML ของ Google Form สาธารณะ
     */
    private function parsePublicFormHtml(string $html): ?array
    {
        $loadData = $this->extractPublicLoadData($html);
        if (!is_array($loadData)) {
            return null;
        }

        $title = $loadData[1][8] ?? $loadData[3] ?? '';
        $description = $loadData[1][0] ?? '';

        if (!$title && preg_match('/<meta\s+property=["\']og:title["\']\s+content=["\']([^"\']+)["\']/i', $html, $m)) {
            $title = html_entity_decode($m[1], ENT_QUOTES | ENT_HTML5, 'UTF-8');
        }

        $items = $loadData[1][1] ?? [];
        if (!is_array($items)) {
            return null;
        }

        $itemImages = $this->extractQuestionImagesFromHtml($html, $items);

        $questions = [];

        foreach ($items as $item) {
            if (!is_array($item)) {
                continue;
            }

            $itemId = $item[0] ?? null;
            $itemTitle = trim((string) ($item[1] ?? ''));
            $itemDescription = trim((string) ($item[2] ?? ''));
            $itemType = $item[3] ?? null;
            $questionMetaList = $item[4] ?? null;

            if (!is_array($questionMetaList) || !isset($questionMetaList[0]) || !is_array($questionMetaList[0])) {
                continue;
            }

            $qMeta = $questionMetaList[0];
            $isRequired = !empty($qMeta[2]) && (int) $qMeta[2] === 1;

            $points = 1;
            if (preg_match('/[\(\[]\s*(\d+(?:\.\d+)?)\s*(?:คะแนน|แต้ม|points?|pts?)\s*[\)\]]/iu', $itemTitle, $pm)) {
                $parsedPoint = (float) $pm[1];
                if ($parsedPoint > 0) {
                    $points = $parsedPoint;
                }
            }

            $imageUrl = ($itemId !== null && isset($itemImages[$itemId])) ? $itemImages[$itemId] : null;

            if (in_array($itemType, [2, 3, 4, 5], true)) {
                $rawOptions = $qMeta[1] ?? [];
                if (!is_array($rawOptions)) {
                    continue;
                }

                $options = [];
                foreach ($rawOptions as $opt) {
                    if (!is_array($opt)) {
                        continue;
                    }
                    $optText = trim((string) ($opt[0] ?? ''));
                    $isOtherOption = !empty($opt[4]) && (int) $opt[4] === 1;
                    if ($optText === '' && $isOtherOption) {
                        continue;
                    }
                    if ($optText !== '') {
                        $options[] = $optText;
                    }
                }

                if (count($options) === 1) {
                    $options[] = 'ตัวเลือกที่ 2';
                }

                if (count($options) < 2) {
                    continue;
                }

                $questions[] = [
                    'title' => $itemTitle !== '' ? $itemTitle : 'คำถามไม่มีชื่อ',
                    'description' => $itemDescription,
                    'image_url' => $imageUrl,
                    'required' => $isRequired,
                    'points' => $points,
                    'question_type' => 'choice',
                    'type' => 'RADIO',
                    'options' => array_slice($options, 0, 10),
                    'correct_answers' => [],
                    'question_answer' => null,
                ];
            } elseif ($itemType === 7) {
                foreach ($questionMetaList as $subQ) {
                    if (!is_array($subQ)) {
                        continue;
                    }
                    $rawOptions = $subQ[1] ?? [];
                    $rowLabel = trim((string) ($subQ[3][0] ?? ''));
                    $options = [];
                    if (is_array($rawOptions)) {
                        foreach ($rawOptions as $opt) {
                            $optText = trim((string) ($opt[0] ?? ''));
                            if ($optText !== '') {
                                $options[] = $optText;
                            }
                        }
                    }
                    if (count($options) >= 2) {
                        $fullRowTitle = ($itemTitle && $rowLabel) ? "{$itemTitle} ({$rowLabel})" : ($rowLabel ?: $itemTitle ?: 'คำถามไม่มีชื่อ');
                        $questions[] = [
                            'title' => $fullRowTitle,
                            'description' => $itemDescription,
                            'image_url' => $imageUrl,
                            'required' => !empty($subQ[2]) && (int) $subQ[2] === 1,
                            'points' => $points,
                            'question_type' => 'choice',
                            'type' => 'RADIO',
                            'options' => array_slice($options, 0, 10),
                            'correct_answers' => [],
                            'question_answer' => null,
                        ];
                    }
                }
            } elseif (in_array($itemType, [0, 1], true)) {
                $questions[] = [
                    'title' => $itemTitle !== '' ? $itemTitle : 'คำถามไม่มีชื่อ',
                    'description' => $itemDescription,
                    'image_url' => $imageUrl,
                    'required' => $isRequired,
                    'points' => $points,
                    'question_type' => 'answer',
                    'type' => $itemType === 1 ? 'PARAGRAPH' : 'SHORT_ANSWER',
                    'options' => [],
                    'correct_answers' => [],
                    'question_answer' => '',
                ];
            }
        }

        return [
            'title' => trim((string) $title),
            'description' => trim((string) $description),
            'source' => 'public_link',
            'questions' => $questions,
        ];
    }

    private function extractPublicLoadData(string $html): ?array
    {
        $pos = strpos($html, 'FB_PUBLIC_LOAD_DATA_');
        if ($pos === false) {
            return null;
        }

        $startBracket = strpos($html, '[', $pos);
        if ($startBracket === false) {
            return null;
        }

        $len = strlen($html);
        $depth = 0;
        $inString = false;
        $escape = false;
        $endBracket = null;

        for ($i = $startBracket; $i < $len; $i++) {
            $ch = $html[$i];

            if ($escape) {
                $escape = false;
                continue;
            }

            if ($ch === '\\' && $inString) {
                $escape = true;
                continue;
            }

            if ($ch === '"') {
                $inString = !$inString;
                continue;
            }

            if (!$inString) {
                if ($ch === '[') {
                    $depth++;
                } elseif ($ch === ']') {
                    $depth--;
                    if ($depth === 0) {
                        $endBracket = $i;
                        break;
                    }
                }
            }
        }

        if ($endBracket === null) {
            return null;
        }

        $jsonStr = substr($html, $startBracket, $endBracket - $startBracket + 1);
        $decoded = json_decode($jsonStr, true);

        return is_array($decoded) ? $decoded : null;
    }

    private function extractQuestionImagesFromHtml(string $html, array $items): array
    {
        $images = [];
        $itemIds = [];

        foreach ($items as $item) {
            if (is_array($item) && isset($item[0])) {
                $itemIds[] = $item[0];
            }
        }

        $positions = [];
        foreach ($itemIds as $id) {
            $needle = '[' . $id . ',';
            $pos = strpos($html, $needle);
            if ($pos !== false) {
                $positions[$id] = $pos;
            }
        }

        asort($positions);
        $orderedIds = array_keys($positions);
        $count = count($orderedIds);

        for ($i = 0; $i < $count; $i++) {
            $id = $orderedIds[$i];
            $start = $positions[$id];
            $end = ($i + 1 < $count) ? $positions[$orderedIds[$i + 1]] : min(strlen($html), $start + 15000);
            $chunk = substr($html, $start, $end - $start);

            if (preg_match('/https:\/\/lh[0-9]*\.googleusercontent\.com\/[a-zA-Z0-9_\-\/\=\?\&\%\.]+/i', $chunk, $m)) {
                $images[$id] = html_entity_decode($m[0], ENT_QUOTES | ENT_HTML5, 'UTF-8');
            }
        }

        return $images;
    }

    private function parseForm($form): array
    {
        $data = [
            'title' => $form->getInfo()->getTitle() ?? '',
            'description' => $form->getInfo()->getDescription() ?? '',
            'source' => 'oauth_api',
            'questions' => [],
        ];

        $items = $form->getItems() ?? [];

        foreach ($items as $item) {
            $questionItem = $item->getQuestionItem();
            if (!$questionItem) {
                continue;
            }

            $q = $questionItem->getQuestion();
            if (!$q) {
                continue;
            }

            $rawPoints = optional($q->getGrading())->getPointValue();
            $points = ($rawPoints !== null && (float) $rawPoints > 0) ? (float) $rawPoints : 1;

            $imageObj = $questionItem->getImage();
            $imageUrl = null;
            if ($imageObj) {
                $imageUrl = $imageObj->getContentUri() ?: $imageObj->getSourceUri();
            }

            $correctAnswers = [];
            if ($q->getGrading() && $q->getGrading()->getCorrectAnswers()) {
                foreach ($q->getGrading()->getCorrectAnswers()->getAnswers() as $ans) {
                    if ($ans->getValue() !== null && $ans->getValue() !== '') {
                        $correctAnswers[] = $ans->getValue();
                    }
                }
            }

            if ($choice = $q->getChoiceQuestion()) {
                $options = [];
                foreach ($choice->getOptions() ?? [] as $opt) {
                    if ($opt->getValue() !== null && trim($opt->getValue()) !== '') {
                        $options[] = trim($opt->getValue());
                    }
                }

                if (count($options) === 1) {
                    $options[] = 'ตัวเลือกที่ 2';
                }

                if (count($options) < 2) {
                    continue;
                }

                $data['questions'][] = [
                    'title' => $item->getTitle() ?: 'คำถามไม่มีชื่อ',
                    'description' => $item->getDescription() ?? '',
                    'image_url' => $imageUrl,
                    'required' => (bool) $q->getRequired(),
                    'points' => $points,
                    'question_type' => 'choice',
                    'type' => $choice->getType() ?: 'RADIO',
                    'options' => array_slice($options, 0, 10),
                    'correct_answers' => $correctAnswers,
                    'question_answer' => null,
                ];
            } elseif ($text = $q->getTextQuestion()) {
                $data['questions'][] = [
                    'title' => $item->getTitle() ?: 'คำถามไม่มีชื่อ',
                    'description' => $item->getDescription() ?? '',
                    'image_url' => $imageUrl,
                    'required' => (bool) $q->getRequired(),
                    'points' => $points,
                    'question_type' => 'answer',
                    'type' => $text->getParagraph() ? 'PARAGRAPH' : 'SHORT_ANSWER',
                    'options' => [],
                    'correct_answers' => $correctAnswers,
                    'question_answer' => $correctAnswers[0] ?? '',
                ];
            }
        }

        return $data;
    }

    private function clearGoogleSession(): void
    {
        session()->forget(['google_token', 'google_user', 'google_redirect_to']);
    }

    private function isValidRedirectUrl($url): bool
    {
        if (str_starts_with($url, '/') && !str_starts_with($url, '//')) {
            return true;
        }

        $parsedUrl = parse_url($url);
        $appHost = parse_url(config('app.url'), PHP_URL_HOST);

        return isset($parsedUrl['host']) && $parsedUrl['host'] === $appHost;
    }
}