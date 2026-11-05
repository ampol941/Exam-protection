/**
 * Header สำหรับ CSRF ของคำขอที่ส่งด้วย fetch()
 *
 * ใช้ cookie XSRF-TOKEN ก่อน เพราะ Laravel อัปเดตค่านี้ทุก response
 * ส่วน <meta name="csrf-token"> จะค้างค่าเก่าหลังล็อกอิน/ล็อกเอาต์ในหน้า Inertia (ไม่มีการโหลดหน้าใหม่)
 * ซึ่งเป็นสาเหตุของ error 419
 */
export function csrfHeaders(): Record<string, string> {
    if (typeof document === 'undefined') {
        return {};
    }

    const match = document.cookie.match(/(?:^|;\s*)XSRF-TOKEN=([^;]+)/);
    if (match) {
        return { 'X-XSRF-TOKEN': decodeURIComponent(match[1]) };
    }

    const meta = document.querySelector<HTMLMetaElement>('meta[name="csrf-token"]')?.content;
    return meta ? { 'X-CSRF-TOKEN': meta } : {};
}
