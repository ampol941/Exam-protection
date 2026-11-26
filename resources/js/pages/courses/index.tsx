import { Alert, Box, Button, Card, CardActionArea, CardContent, Chip, Grid, Paper, Stack, Typography, alpha, useTheme } from '@mui/material';
import { Head, Link } from '@inertiajs/react';
import MenuBookOutlinedIcon from '@mui/icons-material/MenuBookOutlined';
import GroupsOutlinedIcon from '@mui/icons-material/GroupsOutlined';
import ListAltOutlinedIcon from '@mui/icons-material/ListAltOutlined';
import AuthLayout from '@/layouts/AuthLayout';
import PageHeader from '@/components/courses/PageHeader';
import { COURSE_STATUS, type CourseStatus } from '@/components/courses/status';

type Course = {
    id: number;
    title: string;
    status: CourseStatus;
    subject_code: string;
    term: string;
    classrooms: string[];
    students_count: number;
    items_count: number;
};

export default function CourseIndex({ courses, hasTerms }: { courses: Course[]; hasTerms: boolean }) {
    const theme = useTheme();
    const terms = [...new Set(courses.map((c) => c.term))];

    return (
        <AuthLayout mode={1}>
            <Head title="รายวิชา" />
            <PageHeader
                title="รายวิชาของฉัน"
                subtitle="รายวิชาที่คุณสอน ใส่ข้อสอบของแต่ละวิชา แล้วมอบให้ชั้นเรียน นักเรียนในชั้นจะลงทะเบียนให้อัตโนมัติ"
                actions={
                    <Button component={Link} href="/courses/create" variant="contained" disabled={!hasTerms} sx={{ borderRadius: 2, fontWeight: 600 }}>
                        + สร้างรายวิชา
                    </Button>
                }
            />

            {!hasTerms && (
                <Alert severity="warning" sx={{ mb: 3 }}>
                    ยังไม่มีภาคเรียนในระบบ ให้ผู้ดูแลเพิ่มภาคเรียนที่หน้าผู้ดูแลระบบ เมนู "ภาคเรียน" ก่อน จึงจะสร้างรายวิชาได้
                </Alert>
            )}

            {courses.length === 0 && hasTerms && (
                <Paper
                    elevation={0}
                    sx={{ py: 8, px: 3, textAlign: 'center', borderRadius: 3, border: `2px dashed ${alpha(theme.palette.grey[500], 0.25)}` }}
                >
                    <MenuBookOutlinedIcon sx={{ fontSize: 48, color: 'text.disabled', mb: 1 }} />
                    <Typography variant="h6" color="text.secondary">
                        ยังไม่มีรายวิชา
                    </Typography>
                    <Typography variant="body2" color="text.disabled" sx={{ mb: 3 }}>
                        เริ่มจากสร้างรายวิชาแรก แล้วสร้างข้อสอบหรือนำแบบทดสอบที่มีอยู่เข้ามา
                    </Typography>
                    <Button component={Link} href="/courses/create" variant="outlined" sx={{ borderRadius: 2 }}>
                        + สร้างรายวิชา
                    </Button>
                </Paper>
            )}

            {terms.map((term) => (
                <Box key={term} sx={{ mb: 4 }}>
                    <Typography variant="subtitle1" fontWeight={700} color="text.secondary" sx={{ mb: 1.5 }}>
                        ภาคเรียนที่ {term}
                    </Typography>
                    <Grid container spacing={2}>
                        {courses
                            .filter((c) => c.term === term)
                            .map((course) => {
                                const status = COURSE_STATUS[course.status];
                                return (
                                    <Grid key={course.id} size={{ xs: 12, sm: 6, lg: 4 }}>
                                        <Card variant="outlined" sx={{ borderRadius: 3, height: '100%' }}>
                                            <CardActionArea component={Link} href={`/courses/${course.id}`} sx={{ height: '100%', alignItems: 'stretch' }}>
                                                <CardContent>
                                                    <Stack direction="row" justifyContent="space-between" spacing={1} sx={{ mb: 1 }}>
                                                        <Typography variant="body2" color="primary" fontWeight={600}>
                                                            {course.subject_code}
                                                        </Typography>
                                                        <Chip size="small" label={status.label} color={status.color} />
                                                    </Stack>
                                                    <Typography fontWeight={700} sx={{ mb: 1.5, overflowWrap: 'anywhere' }}>
                                                        {course.title}
                                                    </Typography>
                                                    <Stack direction="row" spacing={2} color="text.secondary" flexWrap="wrap" useFlexGap>
                                                        <Stack direction="row" spacing={0.5} alignItems="center">
                                                            <GroupsOutlinedIcon fontSize="small" />
                                                            <Typography variant="body2">{course.students_count} คน</Typography>
                                                        </Stack>
                                                        <Stack direction="row" spacing={0.5} alignItems="center">
                                                            <ListAltOutlinedIcon fontSize="small" />
                                                            <Typography variant="body2">{course.items_count} ข้อสอบ</Typography>
                                                        </Stack>
                                                    </Stack>
                                                    <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                                                        {course.classrooms.length ? course.classrooms.join(', ') : 'ยังไม่ได้มอบให้ชั้นเรียน'}
                                                    </Typography>
                                                </CardContent>
                                            </CardActionArea>
                                        </Card>
                                    </Grid>
                                );
                            })}
                    </Grid>
                </Box>
            ))}
        </AuthLayout>
    );
}
