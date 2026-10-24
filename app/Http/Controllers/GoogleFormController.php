<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Google\Client;
use Google\Service\Forms;
use Google\Service\Oauth2;

class GoogleFormController extends Controller
{
private function client()
{
    $client = new Client();
    $client->setClientId(config('services.google.client_id'));
    $client->setClientSecret(config('services.google.client_secret'));
    $client->setRedirectUri(config('services.google.redirect'));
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
            ]
        ]);

        $redirectTo = session('google_redirect_to', '/');
        session()->forget('google_redirect_to');

        return redirect($redirectTo)->with('success', 'เชื่อมต่อ Google สำเร็จ');
    }

    public function checkSession()
    {
        $token = session('google_token');
        $user = session('google_user');

        if (!$token || !$user) {
            return response()->json([
                'authenticated' => false,
                'user' => null,
            ]);
        }

        $client = $this->client();
        $client->setAccessToken($token);

        if ($client->isAccessTokenExpired()) {

            if (isset($token['refresh_token'])) {
                try {
                    $newToken = $client->fetchAccessTokenWithRefreshToken($token['refresh_token']);
                    session(['google_token' => $newToken]);
                } catch (\Exception $e) {
                    $this->clearGoogleSession();
                    return response()->json([
                        'authenticated' => false,
                        'user' => null,
                    ]);
                }
            } else {
                $this->clearGoogleSession();
                return response()->json([
                    'authenticated' => false,
                    'user' => null,
                ]);
            }
        }

        return response()->json([
            'authenticated' => true,
            'user' => $user,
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

    public function getForm($formId)
    {
        $token = session('google_token');

        if (!$token) {
            return response()->json([
                'error' => 'กรุณาเชื่อมต่อบัญชี Google ก่อน',
                'authenticated' => false,
            ], 401);
        }

        $client = $this->client();
        $client->setAccessToken($token);

        if ($client->isAccessTokenExpired()) {
            if (isset($token['refresh_token'])) {
                try {
                    $newToken = $client->fetchAccessTokenWithRefreshToken($token['refresh_token']);
                    session(['google_token' => $newToken]);
                    $client->setAccessToken($newToken);
                } catch (\Exception $e) {
                    $this->clearGoogleSession();
                    return response()->json([
                        'error' => 'Session หมดอายุ กรุณาเชื่อมต่อใหม่',
                        'authenticated' => false,
                    ], 401);
                }
            } else {
                $this->clearGoogleSession();
                return response()->json([
                    'error' => 'Session หมดอายุ กรุณาเชื่อมต่อใหม่',
                    'authenticated' => false,
                ], 401);
            }
        }

        try {
            $service = new Forms($client);
            $form = $service->forms->get($formId);

            return response()->json($this->parseForm($form));
        } catch (\Google\Service\Exception $e) {
            $statusCode = $e->getCode();

            if ($statusCode === 404) {
                return response()->json([
                    'error' => 'ไม่พบแบบฟอร์มนี้',
                ], 404);
            }

            if ($statusCode === 403) {
                return response()->json([
                    'error' => 'ไม่มีสิทธิ์เข้าถึงแบบฟอร์มนี้',
                ], 403);
            }

            return response()->json([
                'error' => 'เกิดข้อผิดพลาดในการดึงข้อมูล',
            ], 500);
        }
    }

    private function parseForm($form)
    {
        $data = [
            'title' => $form->getInfo()->getTitle(),
            'description' => $form->getInfo()->getDescription(),
            'questions' => []
        ];

        foreach ($form->getItems() as $item) {
            if (!$item->getQuestionItem()) continue;

            $q = $item->getQuestionItem()->getQuestion();

            $question = [
                'title' => $item->getTitle(),
                'required' => $q->getRequired(),
                'points' => optional($q->getGrading())->getPointValue(),
                'type' => null,
                'options' => [],
                'correct_answers' => []
            ];

            if ($choice = $q->getChoiceQuestion()) {
                $question['type'] = $choice->getType();

                foreach ($choice->getOptions() as $opt) {
                    $question['options'][] = $opt->getValue();
                }

                if ($q->getGrading() && $q->getGrading()->getCorrectAnswers()) {
                    foreach ($q->getGrading()->getCorrectAnswers()->getAnswers() as $ans) {
                        $question['correct_answers'][] = $ans->getValue();
                    }
                }
            }

            $data['questions'][] = $question;
        }

        return $data;
    }

    private function clearGoogleSession()
    {
        session()->forget(['google_token', 'google_user', 'google_redirect_to']);
    }

    private function isValidRedirectUrl($url)
    {
        if (str_starts_with($url, '/') && !str_starts_with($url, '//')) {
            return true;
        }

        $parsedUrl = parse_url($url);
        $appHost = parse_url(config('app.url'), PHP_URL_HOST);

        return isset($parsedUrl['host']) && $parsedUrl['host'] === $appHost;
    }
}