export type CourseStatus = 'draft' | 'published' | 'archived';

export const COURSE_STATUS: Record<CourseStatus, { label: string; hint: string; color: 'default' | 'success' | 'warning' }> = {
    draft: { label: 'ฉบับร่าง', hint: 'นักเรียนยังไม่เห็น ใช้เตรียมข้อสอบ', color: 'warning' },
    published: { label: 'เปิดสอบ', hint: 'นักเรียนในชั้นที่เลือกเห็นรายวิชาและเข้าสอบได้', color: 'success' },
    archived: { label: 'จบภาคแล้ว', hint: 'นักเรียนดูผลสอบย้อนหลังได้ ไม่รับนักเรียนใหม่', color: 'default' },
};

export function formatScore(n: number | null | undefined): string {
    return n === null || n === undefined ? '-' : String(Math.round(n * 100) / 100);
}

const DATE_TIME = new Intl.DateTimeFormat('th-TH', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Bangkok' });

/** วันเวลาแบบไทย ตามเวลาประเทศไทยเสมอ ไม่ขึ้นกับเขตเวลาของเครื่องผู้ใช้ */
export function formatDateTime(iso: string | null | undefined): string {
    return iso ? DATE_TIME.format(new Date(iso)) : '-';
}
