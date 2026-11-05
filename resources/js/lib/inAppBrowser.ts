import { useEffect, useState } from 'react';

/**
 * ตรวจจับ In-App Browser ของ Facebook Messenger / Facebook และ LINE
 *
 * เบราว์เซอร์ในแอปเหล่านี้จัดการ focus / fullscreen / visibility ต่างจาก Chrome/Safari
 * ทำให้ระบบกันโกงตรวจจับผิดพลาด และ cookie (เซสชันการสอบ) ไม่ถูกแชร์กับเบราว์เซอร์หลัก
 */
export type InAppBrowserKind = 'messenger' | 'line' | null;

export function detectInAppBrowser(ua: string = typeof navigator !== 'undefined' ? navigator.userAgent : ''): InAppBrowserKind {
    if (!ua) return null;
    // Facebook / Messenger: FBAN, FBAV (iOS/Android app), FBIOS, FB_IAB (Android in-app browser)
    if (/FBAN|FBAV|FBIOS|FB_IAB/i.test(ua)) return 'messenger';
    // LINE: "Line/x.y.z"
    if (/\bLine\//.test(ua)) return 'line';
    return null;
}

export function isAndroid(ua: string = typeof navigator !== 'undefined' ? navigator.userAgent : '') {
    return /Android/i.test(ua);
}

export function isIOS(ua: string = typeof navigator !== 'undefined' ? navigator.userAgent : '') {
    return /iPhone|iPad|iPod/i.test(ua);
}

/**
 * Intent URL สำหรับเปิดหน้าเดิมใน Chrome บน Android (ถ้าไม่มี Chrome จะไปที่ fallback URL)
 */
export function chromeIntentUrl(href: string) {
    const url = new URL(href);
    url.searchParams.delete('openExternalBrowser');
    const target = url.toString();
    const withoutScheme = target.replace(/^https?:\/\//, '');
    return `intent://${withoutScheme}#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(target)};end`;
}

/**
 * ลิงก์สะอาดสำหรับคัดลอกไปวางในเบราว์เซอร์หลัก
 */
export function cleanShareUrl(href: string) {
    const url = new URL(href);
    url.searchParams.delete('openExternalBrowser');
    return url.toString();
}

export async function copyText(text: string): Promise<boolean> {
    try {
        if (navigator.clipboard && window.isSecureContext) {
            await navigator.clipboard.writeText(text);
            return true;
        }
    } catch {
        // บาง in-app browser ไม่อนุญาต clipboard API → ใช้วิธีสำรองด้านล่าง
    }

    try {
        const el = document.createElement('textarea');
        el.value = text;
        el.setAttribute('readonly', '');
        el.style.position = 'fixed';
        el.style.opacity = '0';
        document.body.appendChild(el);
        el.select();
        el.setSelectionRange(0, text.length);
        const ok = document.execCommand('copy');
        document.body.removeChild(el);
        return ok;
    } catch {
        return false;
    }
}

/**
 * คืนชนิดของ in-app browser (null = เบราว์เซอร์หลัก)
 * LINE: ถ้ายังไม่มี ?openExternalBrowser=1 จะเติมแล้ว redirect ให้ LINE เปิดเบราว์เซอร์ภายนอกเองทันที
 */
export function useInAppBrowser(): InAppBrowserKind {
    const [kind] = useState<InAppBrowserKind>(() => detectInAppBrowser());

    useEffect(() => {
        if (kind !== 'line') return;
        const url = new URL(window.location.href);
        if (url.searchParams.get('openExternalBrowser') === '1') return; // กันวน redirect
        url.searchParams.set('openExternalBrowser', '1');
        window.location.replace(url.toString());
    }, [kind]);

    return kind;
}
