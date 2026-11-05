<?php

namespace App\Http\Middleware;

use Illuminate\Http\Middleware\TrustProxies;

/**
 * เชื่อ header X-Forwarded-* เฉพาะจาก proxy ที่ตั้งไว้ใน TRUSTED_PROXIES
 * ถ้าเชื่อทุกที่ ใครก็ปลอม IP ได้ ทำให้เลี่ยงการจำกัดจำนวนครั้งล็อกอินได้
 */
class TrustConfiguredProxies extends TrustProxies
{
    protected function proxies()
    {
        $proxies = trim((string) config('app.trusted_proxies'));

        return $proxies === '*'
            ? '*'
            : array_values(array_filter(array_map('trim', explode(',', $proxies))));
    }
}
