import { Alert, Box, Chip, LinearProgress, List, ListItemButton, ListItemIcon, ListItemText, Paper, Stack, Typography } from '@mui/material';
import { Head, Link } from '@inertiajs/react';
import ArticleOutlinedIcon from '@mui/icons-material/ArticleOutlined';
import QuizOutlinedIcon from '@mui/icons-material/QuizOutlined';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import AssignmentOutlinedIcon from '@mui/icons-material/AssignmentOutlined';
import EmojiEventsOutlinedIcon from '@mui/icons-material/EmojiEventsOutlined';
import { Button } from '@mui/material';
import { SUBMISSION_STATUS, formatDue, formatScore } from '@/components/courses/status';
import ForumOutlinedIcon from '@mui/icons-material/ForumOutlined';
import AnnouncementList, { type Announcement } from '@/components/courses/Announcements';
import AuthLayout from '@/layouts/AuthLayout';
import PageHeader from '@/components/courses/PageHeader';
import InAppBrowserGuard from '@/components/exams/InAppBrowserGuard';
import { useInAppBrowser } from '@/lib/inAppBrowser';

export type CourseHeader = {
    id: number;
    title: string;
    description: string | null;
    subject_code: string;
    term: string;
    teacher: string;
    archived: boolean;
};

type Item = {
    id: number;
    type: 'lesson' | 'exam' | 'assignment';
    title: string;
    href: string;
    done: boolean;
    status: string | null;
    due_at: string | null;
};
type Section = { id: number; title: string; description: string | null; items: Item[] };
type Attendance = { present: number; late: number; absent: number; leave: number; total: number; percent: number | null; at_risk: boolean };
type Props = {
    course: CourseHeader;
    progress: { done: number; total: number; percent: number };
    sections: Section[];
    announcements: Announcement[];
    attendance: Attendance;
    minPercent: number;
};

const EXAM_STATUS: Record<string, string> = {
    not_started: 'ยังไม่ได้สอบ',
    started: 'กำลังสอบ',
    paused: 'ถูกพัก รออาจารย์',
    finished: 'ส่งแล้ว',
    banned: 'ถูกระงับ',
    retake: 'ไม่ผ่าน — สอบแก้ได้',
};

export default function StudentCourse({ course, progress, sections, announcements, attendance, minPercent }: Props) {
    const inAppBrowser = useInAppBrowser();

    return (
        <AuthLayout>
            <Head title={course.title} />
            <PageHeader
                overline={`${course.subject_code} • ภาคเรียนที่ ${course.term}`}
                title={course.title}
                subtitle={`ผู้สอน: ${course.teacher}`}
                actions={
                    <>
                        <Button component={Link} href={`/student/courses/${course.id}/grades`} variant="outlined" startIcon={<EmojiEventsOutlinedIcon />} sx={{ borderRadius: 2 }}>
                            คะแนนของฉัน
                        </Button>
                        <Button component={Link} href={`/discuss/${course.id}`} variant="outlined" startIcon={<ForumOutlinedIcon />} sx={{ borderRadius: 2 }}>
                            ถามตอบ
                        </Button>
                    </>
                }
            />

            {course.archived && (
                <Alert severity="info" sx={{ mb: 2 }}>
                    รายวิชานี้จบภาคเรียนแล้ว ดูเนื้อหาย้อนหลังได้อย่างเดียว
                </Alert>
            )}

            {course.description && (
                <Typography color="text.secondary" sx={{ mb: 2, whiteSpace: 'pre-wrap' }}>
                    {course.description}
                </Typography>
            )}

            {announcements.length > 0 && (
                <Box sx={{ mb: 3 }}>
                    <AnnouncementList items={announcements.slice(0, 5)} />
                </Box>
            )}

            {attendance.total > 0 && (
                <Alert severity={attendance.at_risk ? 'error' : 'success'} sx={{ mb: 2 }}>
                    <b>เวลาเรียน {formatScore(attendance.percent)}%</b> — มา {attendance.present} • สาย {attendance.late} • ขาด {attendance.absent} • ลา{' '}
                    {attendance.leave} จาก {attendance.total} คาบ
                    {attendance.at_risk && ` ต่ำกว่า ${minPercent}% อาจไม่มีสิทธิ์สอบ (มส.) ให้ติดต่อครูผู้สอน`}
                </Alert>
            )}

            <Paper variant="outlined" sx={{ p: 2, mb: 3, borderRadius: 3 }}>
                <Stack direction="row" justifyContent="space-between" sx={{ mb: 1 }}>
                    <Typography fontWeight={600}>ความคืบหน้า</Typography>
                    <Typography color="text.secondary">
                        {progress.done}/{progress.total} รายการ ({progress.percent}%)
                    </Typography>
                </Stack>
                <LinearProgress variant="determinate" value={progress.percent} sx={{ height: 10, borderRadius: 5 }} />
            </Paper>

            {sections.length === 0 && <Alert severity="info">อาจารย์ยังไม่ได้เพิ่มเนื้อหาในรายวิชานี้</Alert>}

            <Stack spacing={2}>
                {sections.map((section) => (
                    <Paper key={section.id} variant="outlined" sx={{ borderRadius: 3, overflow: 'hidden' }}>
                        <Box sx={{ p: 2, bgcolor: 'action.hover' }}>
                            <Typography fontWeight={700}>{section.title}</Typography>
                            {section.description && (
                                <Typography variant="body2" color="text.secondary" sx={{ whiteSpace: 'pre-wrap' }}>
                                    {section.description}
                                </Typography>
                            )}
                        </Box>
                        <List disablePadding>
                            {section.items.map((item) => (
                                <ListItemButton key={item.id} component={Link} href={item.href} divider>
                                    <ListItemIcon sx={{ minWidth: 40 }}>
                                        {item.done ? (
                                            <CheckCircleIcon color="success" />
                                        ) : item.type === 'lesson' ? (
                                            <ArticleOutlinedIcon color="primary" />
                                        ) : item.type === 'assignment' ? (
                                            <AssignmentOutlinedIcon color="success" />
                                        ) : (
                                            <QuizOutlinedIcon color="secondary" />
                                        )}
                                    </ListItemIcon>
                                    <ListItemText
                                        primary={item.title}
                                        secondary={
                                            item.type === 'lesson'
                                                ? 'บทเรียน'
                                                : item.type === 'exam'
                                                  ? 'ข้อสอบ'
                                                  : `งาน • ${formatDue(item.due_at)}`
                                        }
                                        sx={{ overflowWrap: 'anywhere' }}
                                    />
                                    {item.status && item.type === 'exam' && (
                                        <Chip
                                            size="small"
                                            label={EXAM_STATUS[item.status]}
                                            color={item.status === 'finished' ? 'success' : item.status === 'not_started' ? 'default' : 'warning'}
                                            sx={{ ml: 1 }}
                                        />
                                    )}
                                    {item.status && item.type === 'assignment' && (
                                        <Chip
                                            size="small"
                                            label={item.status === 'submitted' ? 'ส่งแล้ว' : SUBMISSION_STATUS[item.status].label}
                                            color={SUBMISSION_STATUS[item.status].color}
                                            sx={{ ml: 1 }}
                                        />
                                    )}
                                </ListItemButton>
                            ))}
                        </List>
                    </Paper>
                ))}
            </Stack>
            <InAppBrowserGuard kind={inAppBrowser} />
        </AuthLayout>
    );
}
