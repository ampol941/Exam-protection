import { useState } from 'react';
import { usePage } from '@inertiajs/react';
import { Alert, AlertTitle, Button, Stack } from '@mui/material';
import RateReviewOutlinedIcon from '@mui/icons-material/RateReviewOutlined';
import OpenInNewIcon from '@mui/icons-material/OpenInNew';

// แบบสอบถามความพึงพอใจ (Google Form) ลิงก์มาจาก config('services.feedback_form.url') ผ่าน shared prop feedbackUrl
// ไม่แสดงในหน้าทำข้อสอบ: การสลับไปเปิดแบบสอบถามจะถูกนับเป็นการสลับหน้าจอ

const DONE_KEY = 'formguard:feedback:done';
const LATER_KEY = 'formguard:feedback:later';
const LATER_DAYS = 3;

export function useFeedbackUrl(): string | null {
    const { feedbackUrl } = usePage().props as { feedbackUrl?: string | null };
    return feedbackUrl || null;
}

function read(key: string): string | null {
    try {
        return localStorage.getItem(key);
    } catch {
        return null;
    }
}

function write(key: string, value: string) {
    try {
        localStorage.setItem(key, value);
    } catch {
        // โหมดส่วนตัวหรือปิด storage: แสดงต่อไปตามปกติ
    }
}

function hidden(url: string): boolean {
    // เปลี่ยนลิงก์แบบสอบถามแล้ว ให้ทุกคนเห็นใหม่
    if (read(DONE_KEY) === url) return true;
    const later = Number(read(LATER_KEY) ?? 0);
    return later > Date.now();
}

/** กล่องชวนทำแบบสอบถาม กด "ไว้ทีหลัง" ซ่อน 3 วัน กดทำแล้วซ่อนจนกว่าจะเปลี่ยนลิงก์ */
export default function FeedbackPrompt({ compact = false }: { compact?: boolean }) {
    const url = useFeedbackUrl();
    const [show, setShow] = useState(() => (url ? !hidden(url) : false));

    if (!url || !show) return null;

    const open = () => {
        write(DONE_KEY, url);
        setShow(false);
    };
    const later = () => {
        write(LATER_KEY, String(Date.now() + LATER_DAYS * 24 * 60 * 60 * 1000));
        setShow(false);
    };

    return (
        <Alert
            icon={<RateReviewOutlinedIcon />}
            severity="info"
            variant="outlined"
            sx={{ mb: compact ? 0 : 3, mt: compact ? 3 : 0, borderRadius: 2, textAlign: 'left', bgcolor: 'background.paper' }}
        >
            <AlertTitle sx={{ fontWeight: 700 }}>ช่วยตอบแบบสอบถามการใช้งานระบบ</AlertTitle>
            ใช้เวลาไม่กี่นาที ความเห็นของคุณช่วยให้เราปรับปรุงระบบให้ใช้งานง่ายขึ้น
            <Stack direction="row" spacing={1} sx={{ mt: 1.5 }} flexWrap="wrap" useFlexGap>
                <Button
                    variant="contained"
                    size="small"
                    href={url}
                    target="_blank"
                    rel="noopener noreferrer"
                    endIcon={<OpenInNewIcon fontSize="small" />}
                    onClick={open}
                >
                    ทำแบบสอบถาม
                </Button>
                <Button size="small" color="inherit" onClick={later}>
                    ไว้ทีหลัง
                </Button>
            </Stack>
        </Alert>
    );
}
