export type CourseStatus = 'draft' | 'published' | 'archived';

export const COURSE_STATUS: Record<CourseStatus, { label: string; hint: string; color: 'default' | 'success' | 'warning' }> = {
    draft: { label: 'ฉบับร่าง', hint: 'นักเรียนยังไม่เห็น ใช้เตรียมเนื้อหา', color: 'warning' },
    published: { label: 'เปิดเรียน', hint: 'นักเรียนในชั้นที่เลือกเห็นและเรียนได้', color: 'success' },
    archived: { label: 'จบภาคแล้ว', hint: 'นักเรียนดูย้อนหลังได้อย่างเดียว ไม่รับนักเรียนใหม่', color: 'default' },
};

export function formatBytes(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
    return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

const DATE_TIME = new Intl.DateTimeFormat('th-TH', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Bangkok' });

/** วันเวลาแบบไทย ตามเวลาประเทศไทยเสมอ ไม่ขึ้นกับเขตเวลาของเครื่องผู้ใช้ */
export function formatDateTime(iso: string | null | undefined): string {
    return iso ? DATE_TIME.format(new Date(iso)) : '-';
}

/** กำหนดส่งพร้อมคำนำหน้า เช่น "ส่ง 20 พ.ย. 2569 23:59" หรือ "ไม่มีกำหนดส่ง" */
export function formatDue(iso: string | null | undefined): string {
    return iso ? `ส่ง ${formatDateTime(iso)}` : 'ไม่มีกำหนดส่ง';
}

export function formatScore(n: number | null | undefined): string {
    return n === null || n === undefined ? '-' : String(Math.round(n * 100) / 100);
}

export const SUBMISSION_STATUS: Record<string, { label: string; color: 'default' | 'info' | 'success' | 'warning' }> = {
    missing: { label: 'ยังไม่ส่ง', color: 'default' },
    submitted: { label: 'ส่งแล้ว รอตรวจ', color: 'info' },
    graded: { label: 'ตรวจแล้ว', color: 'success' },
};
