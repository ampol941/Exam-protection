<?php

function legalPageFrom(string $page, ?string $referer)
{
    return test()
        ->withHeaders($referer ? ['Referer' => $referer] : [])
        ->get("http://localhost/{$page}");
}

test('the back link returns to the page the visitor came from', function (string $page) {
    legalPageFrom($page, 'http://localhost/auth/login')
        ->assertOk()
        ->assertSee('href="/auth/login"', false);
})->with(['privacy-policy', 'terms-of-service']);

test('the back link keeps the query string', function () {
    legalPageFrom('privacy-policy', 'http://localhost/forms?page=2')
        ->assertSee('href="/forms?page=2"', false);
});

test('moving between the legal pages keeps the original page', function () {
    legalPageFrom('privacy-policy', 'http://localhost/auth/login');

    legalPageFrom('terms-of-service', 'http://localhost/privacy-policy')
        ->assertSee('href="/auth/login"', false);
});

test('opening the page directly falls back to the home page', function () {
    legalPageFrom('privacy-policy', null)
        ->assertSee('href="/" class="btn', false)
        ->assertSee('ย้อนกลับ')
        ->assertDontSee('กลับสู่หน้าหลัก');
});

test('another website cannot become the back link', function (string $referer) {
    legalPageFrom('privacy-policy', $referer)
        ->assertOk()
        ->assertDontSee('evil.example');
})->with([
    'https://evil.example/phish',
    'http://localhost.evil.example/phish',
]);

test('the legal pages no longer describe a Google account connection', function (string $page) {
    legalPageFrom($page, null)
        ->assertOk()
        ->assertDontSee('OAuth')
        ->assertDontSee('โทเคน')
        ->assertDontSee('การเชื่อมต่อบัญชี Google')
        ->assertSee('Google Form');
})->with(['privacy-policy', 'terms-of-service']);

test('the last updated date does not change by itself', function (string $page) {
    legalPageFrom($page, null)->assertSee('อัปเดตล่าสุด: 4 พฤศจิกายน 2569');
})->with(['privacy-policy', 'terms-of-service']);

test('a path that looks like another site stays on this site', function () {
    legalPageFrom('privacy-policy', 'http://localhost//evil.example/phish')
        ->assertDontSee('href="//evil.example', false);
});
