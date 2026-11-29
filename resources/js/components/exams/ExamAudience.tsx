import { Link } from '@inertiajs/react';
import GroupsOutlinedIcon from '@mui/icons-material/GroupsOutlined';
import MenuBookOutlinedIcon from '@mui/icons-material/MenuBookOutlined';
import WarningAmberIcon from '@mui/icons-material/WarningAmber';
import { Alert, AlertTitle, Button, Chip, Stack } from '@mui/material';

// จาก ExamSession::audience(): ใครเข้าสอบข้อสอบนี้ได้
export type Audience = {
    classrooms: string[];
    course: { id: number; title: string; label: string; ok: boolean; problem: string | null } | null;
    reachable: boolean;
};

/** สาเหตุที่ยังไม่มีใครเข้าสอบได้ (ใช้เมื่อ reachable = false) */
export function audienceProblem(audience: Audience): string {
    return audience.course
        ? `ข้อสอบอยู่ในรายวิชา ${audience.course.label} แต่${audience.course.problem} และแบบทดสอบไม่ได้เลือกชั้นเรียนไว้`
        : 'แบบทดสอบนี้ยังไม่ได้เลือกชั้นเรียน และไม่ได้อยู่ในรายวิชาใด';
}

/** ใครเข้าสอบได้ เป็นข้อความสั้น (ใช้เมื่อ reachable = true) */
export function audienceSummary(audience: Audience): string {
    const parts = [];
    if (audience.classrooms.length) parts.push(`ชั้นเรียน ${audience.classrooms.join(', ')}`);
    if (audience.course?.ok) parts.push(`นักเรียนในรายวิชา ${audience.course.label}`);
    return parts.join(' และ ');
}

/** ปุ่มพาไปแก้: เลือกชั้นเรียนในแบบทดสอบ หรือไปที่รายวิชา */
export function AudienceFixButtons({ audience, formId }: { audience: Audience; formId: string }) {
    return (
        <Stack direction="row" spacing={1} sx={{ mt: 1.5 }} flexWrap="wrap" useFlexGap>
            <Button size="small" variant="contained" color="warning" component={Link} href={`/forms/${formId}/edit`}>
                เลือกชั้นเรียนที่สอบ
            </Button>
            {audience.course ? (
                <Button size="small" color="inherit" component={Link} href={`/courses/${audience.course.id}`}>
                    ไปที่รายวิชา
                </Button>
            ) : (
                <Button size="small" color="inherit" component={Link} href="/courses">
                    เพิ่มเข้ารายวิชา
                </Button>
            )}
        </Stack>
    );
}

/** ป้ายสั้นบนการ์ดแบบทดสอบ: บอกว่าใครสอบได้ หรือเตือนว่ายังไม่มีใครสอบได้ */
export function AudienceChip({ audience }: { audience?: Audience }) {
    if (!audience) return null;
    if (!audience.reachable) {
        return (
            <Chip
                size="small"
                color="warning"
                icon={<WarningAmberIcon />}
                label="ยังไม่มีนักเรียนเข้าสอบได้"
                sx={{ height: 24, fontSize: '0.75rem' }}
            />
        );
    }
    const label = audience.course?.ok ? audience.course.label : audience.classrooms.join(', ');

    return (
        <Chip
            size="small"
            variant="outlined"
            color="primary"
            icon={audience.course?.ok ? <MenuBookOutlinedIcon /> : <GroupsOutlinedIcon />}
            label={label}
            sx={{ height: 24, fontSize: '0.75rem', maxWidth: '100%' }}
        />
    );
}

/** กล่องในหน้าคุมสอบ: เตือนเมื่อไม่มีนักเรียนคนไหนเข้าสอบได้ พร้อมทางแก้ */
export function AudienceAlert({ audience, formId }: { audience?: Audience; formId: string }) {
    if (!audience || audience.reachable) return null;

    return (
        <Alert severity="warning" sx={{ mb: 3, borderRadius: 2 }}>
            <AlertTitle sx={{ fontWeight: 700 }}>ยังไม่มีนักเรียนคนไหนเข้าสอบข้อสอบนี้ได้</AlertTitle>
            {audienceProblem(audience)} นักเรียนที่เปิดลิงก์จะถูกส่งกลับหน้าหลัก รายชื่อจึงไม่ขึ้นในหน้านี้
            <AudienceFixButtons audience={audience} formId={formId} />
        </Alert>
    );
}
