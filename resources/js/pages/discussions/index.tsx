import { useState } from 'react';
import {
    Alert,
    Button,
    Chip,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    List,
    ListItemButton,
    ListItemText,
    Pagination,
    Paper,
    Stack,
    TextField,
    Typography,
} from '@mui/material';
import { Head, Link, router, useForm } from '@inertiajs/react';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import PushPinIcon from '@mui/icons-material/PushPin';
import LockOutlinedIcon from '@mui/icons-material/LockOutlined';
import ChatBubbleOutlineIcon from '@mui/icons-material/ChatBubbleOutline';
import AuthLayout from '@/layouts/AuthLayout';
import PageHeader from '@/components/courses/PageHeader';
import { formatDateTime } from '@/components/courses/status';

export type DiscussionCourse = { id: number; title: string; archived: boolean; is_teacher: boolean; back_url: string };
export type Author = { name: string; role: 'teacher' | 'student' | 'unknown' };
type Thread = { id: number; title: string; author: Author; posts_count: number; pinned: boolean; locked: boolean; last_post_at: string };
type Props = { course: DiscussionCourse; threads: { data: Thread[]; current_page: number; last_page: number } };

export function AuthorLabel({ author }: { author: Author }) {
    return (
        <>
            {author.name}
            {author.role === 'teacher' && <Chip component="span" size="small" color="primary" label="ครู" sx={{ ml: 0.75, height: 18, fontSize: 11 }} />}
        </>
    );
}

export default function DiscussionIndex({ course, threads }: Props) {
    const [open, setOpen] = useState(false);
    const form = useForm({ title: '', body: '' });

    return (
        <AuthLayout>
            <Head title={`กระดานถามตอบ: ${course.title}`} />
            <Button component={Link} href={course.back_url} startIcon={<ArrowBackIcon />} sx={{ mb: 1 }}>
                {course.title}
            </Button>
            <PageHeader
                overline="กระดานถามตอบ"
                title={course.title}
                subtitle={course.is_teacher ? 'นักเรียนตั้งคำถามได้ คุณจะได้รับแจ้งเตือนเมื่อมีคำถามหรือคำตอบใหม่' : 'ถามครูหรือเพื่อนในรายวิชาได้ที่นี่ ทุกคนในรายวิชาเห็นข้อความ'}
                actions={
                    !course.archived && (
                        <Button variant="contained" onClick={() => setOpen(true)} sx={{ borderRadius: 2 }}>
                            + ตั้งกระทู้
                        </Button>
                    )
                }
            />

            {course.archived && (
                <Alert severity="info" sx={{ mb: 2 }}>
                    รายวิชานี้จบภาคเรียนแล้ว อ่านได้อย่างเดียว
                </Alert>
            )}

            {threads.data.length === 0 ? (
                <Alert severity="info">ยังไม่มีกระทู้</Alert>
            ) : (
                <Paper variant="outlined" sx={{ borderRadius: 3, overflow: 'hidden' }}>
                    <List disablePadding>
                        {threads.data.map((t) => (
                            <ListItemButton key={t.id} component={Link} href={`/discuss/${course.id}/${t.id}`} divider>
                                <ListItemText
                                    primary={
                                        <Stack direction="row" spacing={0.75} alignItems="center">
                                            {t.pinned && <PushPinIcon fontSize="small" color="warning" />}
                                            {t.locked && <LockOutlinedIcon fontSize="small" color="disabled" />}
                                            <Typography fontWeight={600} sx={{ overflowWrap: 'anywhere' }}>
                                                {t.title}
                                            </Typography>
                                        </Stack>
                                    }
                                    secondary={
                                        <>
                                            <AuthorLabel author={t.author} /> • ล่าสุด {formatDateTime(t.last_post_at)}
                                        </>
                                    }
                                    secondaryTypographyProps={{ component: 'div' }}
                                />
                                <Stack direction="row" spacing={0.5} alignItems="center" color="text.secondary" sx={{ ml: 1 }}>
                                    <ChatBubbleOutlineIcon fontSize="small" />
                                    <Typography variant="body2">{t.posts_count}</Typography>
                                </Stack>
                            </ListItemButton>
                        ))}
                    </List>
                </Paper>
            )}

            {threads.last_page > 1 && (
                <Pagination
                    sx={{ mt: 2, display: 'flex', justifyContent: 'center' }}
                    page={threads.current_page}
                    count={threads.last_page}
                    onChange={(_, page) => router.get(`/discuss/${course.id}`, { page }, { preserveScroll: true })}
                />
            )}

            <Dialog open={open} onClose={() => setOpen(false)} fullWidth maxWidth="sm">
                <form
                    onSubmit={(e) => {
                        e.preventDefault();
                        form.post(`/discuss/${course.id}`);
                    }}
                >
                    <DialogTitle>ตั้งกระทู้</DialogTitle>
                    <DialogContent>
                        <Stack spacing={2.5} sx={{ mt: 1 }}>
                            <TextField
                                label="หัวข้อ"
                                required
                                autoFocus
                                value={form.data.title}
                                onChange={(e) => form.setData('title', e.target.value)}
                                error={!!form.errors.title}
                                helperText={form.errors.title}
                            />
                            <TextField
                                label="รายละเอียด"
                                required
                                multiline
                                minRows={4}
                                value={form.data.body}
                                onChange={(e) => form.setData('body', e.target.value)}
                                error={!!form.errors.body}
                                helperText={form.errors.body}
                            />
                        </Stack>
                    </DialogContent>
                    <DialogActions>
                        <Button onClick={() => setOpen(false)}>ยกเลิก</Button>
                        <Button type="submit" variant="contained" disabled={form.processing}>
                            ตั้งกระทู้
                        </Button>
                    </DialogActions>
                </form>
            </Dialog>
        </AuthLayout>
    );
}
