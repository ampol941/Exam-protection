// เข้าโหมดเต็มจอ ต้องเรียกจากการกดของผู้ใช้โดยตรง (เบราว์เซอร์ไม่ยอมให้เข้าเองหลังโหลดหน้า)
// Safari รุ่นเก่าและ iPad ใช้ชื่อแบบ webkit ส่วน iPhone เข้าเต็มจอทั้งหน้าไม่ได้เลย ระบบจึงไม่บังคับ
type FullscreenElement = HTMLElement & { webkitRequestFullscreen?: () => Promise<void> | void };
type FullscreenDocument = Document & { webkitFullscreenElement?: Element | null };

export function isFullscreen(): boolean {
    const doc = document as FullscreenDocument;
    return !!(doc.fullscreenElement || doc.webkitFullscreenElement);
}

export function enterFullscreen(): void {
    if (isFullscreen()) return;
    const el = document.documentElement as FullscreenElement;
    try {
        if (el.requestFullscreen) {
            el.requestFullscreen().catch(() => {});
        } else {
            el.webkitRequestFullscreen?.();
        }
    } catch {
        // เบราว์เซอร์ไม่รองรับ: สอบต่อได้ตามปกติ
    }
}
