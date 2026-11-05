<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\View\View;

class LegalPageController extends Controller
{
    private const LEGAL_PATHS = ['privacy-policy', 'terms-of-service'];

    public function privacy(Request $request): View
    {
        return view('privacy-policy', ['backUrl' => $this->backUrl($request)]);
    }

    public function terms(Request $request): View
    {
        return view('terms-of-service', ['backUrl' => $this->backUrl($request)]);
    }

    /**
     * หน้าที่ผู้ใช้จากมา จำไว้ใน session เพราะผู้ใช้อาจสลับไปมาระหว่างหน้านโยบายกับข้อกำหนดก่อนกดย้อนกลับ
     * เก็บเฉพาะ path ของเว็บนี้ กันการพาออกไปเว็บอื่นผ่าน header Referer
     */
    private function backUrl(Request $request): string
    {
        $referer = parse_url((string) $request->headers->get('referer'));

        if (($referer['host'] ?? null) === $request->getHost()) {
            $path = '/'.ltrim($referer['path'] ?? '/', '/');

            if (!in_array(trim($path, '/'), self::LEGAL_PATHS, true)) {
                $query = isset($referer['query']) ? '?'.$referer['query'] : '';
                $request->session()->put('legal_back_url', $path.$query);
            }
        }

        return $request->session()->get('legal_back_url', '/');
    }
}
