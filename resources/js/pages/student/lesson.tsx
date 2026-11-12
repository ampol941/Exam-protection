import { Alert, Box, Button, Card, List, ListItemButton, ListItemIcon, ListItemText, Paper, Stack, Typography } from '@mui/material';
import { Head, Link, router } from '@inertiajs/react';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import RadioButtonUncheckedIcon from '@mui/icons-material/RadioButtonUnchecked';
import InsertDriveFileOutlinedIcon from '@mui/icons-material/InsertDriveFileOutlined';
import OpenInNewIcon from '@mui/icons-material/OpenInNew';
import AuthLayout from '@/layouts/AuthLayout';
import RichText from '@/components/courses/RichText';
import InAppBrowserGuard from '@/components/exams/InAppBrowserGuard';
import { useInAppBrowser } from '@/lib/inAppBrowser';
import { formatBytes } from '@/components/courses/status';
import type { CourseHeader } from './course';

type Nav = { title: string; href: string } | null;
type Props = {
    course: CourseHeader;
    lesson: {
        id: number;
        title: string;
        content: string | null;
        video_url: string | null;
        embed_url: string | null;
        attachments: { id: number; name: string; size: number; url: string }[];
        completed: boolean;
    };
    previous: Nav;
    next: Nav;
};

export default function StudentLesson({ course, lesson, previous, next }: Props) {
    const inAppBrowser = useInAppBrowser();
    const toggle = () =>
        router.post(`/student/courses/${course.id}/lessons/${lesson.id}/complete`, { completed: !lesson.completed }, { preserveScroll: true });

    return (
        <AuthLayout>
            <Head title={lesson.title} />
            <Button component={Link} href={`/student/courses/${course.id}`} startIcon={<ArrowBackIcon />} sx={{ mb: 1 }}>
                {course.title}
            </Button>
            <Typography variant="h5" fontWeight={700} sx={{ mb: 2, overflowWrap: 'anywhere' }}>
                {lesson.title}
            </Typography>

            {lesson.embed_url && (
                <Box sx={{ position: 'relative', pt: '56.25%', mb: 3, borderRadius: 3, overflow: 'hidden', bgcolor: 'black' }}>
                    <Box
                        component="iframe"
                        src={lesson.embed_url}
                        title={lesson.title}
                        allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                        allowFullScreen
                        referrerPolicy="strict-origin-when-cross-origin"
                        sx={{ position: 'absolute', inset: 0, width: '100%', height: '100%', border: 0 }}
                    />
                </Box>
            )}
            {lesson.video_url && !lesson.embed_url && (
                <Button href={lesson.video_url} target="_blank" rel="noopener noreferrer" variant="outlined" startIcon={<OpenInNewIcon />} sx={{ mb: 3 }}>
                    เปิดวิดีโอ
                </Button>
            )}

            {lesson.content && (
                <Paper variant="outlined" sx={{ p: { xs: 2, md: 3 }, mb: 3, borderRadius: 3 }}>
                    <RichText text={lesson.content} />
                </Paper>
            )}

            {lesson.attachments.length > 0 && (
                <Card variant="outlined" sx={{ mb: 3, borderRadius: 3 }}>
                    <Typography fontWeight={600} sx={{ px: 2, pt: 2 }}>
                        เอกสารประกอบ
                    </Typography>
                    <List>
                        {lesson.attachments.map((file) => (
                            // ไม่ใช่หน้า Inertia: เปิดไฟล์ในแท็บใหม่
                            <ListItemButton key={file.id} component="a" href={file.url} target="_blank" rel="noopener">
                                <ListItemIcon sx={{ minWidth: 40 }}>
                                    <InsertDriveFileOutlinedIcon />
                                </ListItemIcon>
                                <ListItemText primary={file.name} secondary={formatBytes(file.size)} sx={{ overflowWrap: 'anywhere' }} />
                            </ListItemButton>
                        ))}
                    </List>
                </Card>
            )}

            {!lesson.content && !lesson.video_url && lesson.attachments.length === 0 && (
                <Alert severity="info" sx={{ mb: 3 }}>
                    บทเรียนนี้ยังไม่มีเนื้อหา
                </Alert>
            )}

            {course.archived ? (
                <Alert severity="info" sx={{ mb: 3 }}>
                    รายวิชานี้จบภาคเรียนแล้ว
                </Alert>
            ) : (
                <Button
                    fullWidth
                    size="large"
                    variant={lesson.completed ? 'outlined' : 'contained'}
                    color={lesson.completed ? 'success' : 'primary'}
                    startIcon={lesson.completed ? <CheckCircleIcon /> : <RadioButtonUncheckedIcon />}
                    onClick={toggle}
                    sx={{ mb: 3, borderRadius: 2, fontWeight: 600 }}
                >
                    {lesson.completed ? 'เรียนจบแล้ว (กดเพื่อยกเลิก)' : 'ทำเครื่องหมายว่าเรียนจบแล้ว'}
                </Button>
            )}

            <Stack direction="row" justifyContent="space-between" spacing={2}>
                {previous ? (
                    <Button component={Link} href={previous.href} startIcon={<ArrowBackIcon />} sx={{ textAlign: 'left' }}>
                        {previous.title}
                    </Button>
                ) : (
                    <span />
                )}
                {next && (
                    <Button component={Link} href={next.href} endIcon={<ArrowForwardIcon />} sx={{ textAlign: 'right' }}>
                        {next.title}
                    </Button>
                )}
            </Stack>
            <InAppBrowserGuard kind={inAppBrowser} />
        </AuthLayout>
    );
}
