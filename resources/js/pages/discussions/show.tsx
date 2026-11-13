import { Alert, Box, Button, Divider, IconButton, Paper, Stack, TextField, Tooltip, Typography } from '@mui/material';
import { Head, Link, router, useForm } from '@inertiajs/react';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import PushPinOutlinedIcon from '@mui/icons-material/PushPinOutlined';
import LockOutlinedIcon from '@mui/icons-material/LockOutlined';
import LockOpenOutlinedIcon from '@mui/icons-material/LockOpenOutlined';
import AuthLayout from '@/layouts/AuthLayout';
import RichText from '@/components/courses/RichText';
import { formatDateTime } from '@/components/courses/status';
import { AuthorLabel, type Author, type DiscussionCourse } from './index';

type Post = { id: number; body: string; author: Author; created_at: string; can_delete: boolean };
type Props = {
    course: DiscussionCourse;
    thread: { id: number; title: string; body: string; author: Author; created_at: string; pinned: boolean; locked: boolean; can_delete: boolean };
    posts: Post[];
    canReply: boolean;
};

export default function DiscussionShow({ course, thread, posts, canReply }: Props) {
    const base = `/discuss/${course.id}/${thread.id}`;
    const form = useForm({ body: '' });
    const opts = { preserveScroll: true };

    return (
        <AuthLayout>
            <Head title={thread.title} />
            <Button component={Link} href={`/discuss/${course.id}`} startIcon={<ArrowBackIcon />} sx={{ mb: 1 }}>
                กระดานถามตอบ
            </Button>

            <Paper variant="outlined" sx={{ p: { xs: 2, md: 3 }, borderRadius: 3, mb: 2 }}>
                <Stack direction="row" justifyContent="space-between" alignItems="flex-start" spacing={1}>
                    <Box sx={{ minWidth: 0 }}>
                        <Typography variant="h6" fontWeight={700} sx={{ overflowWrap: 'anywhere' }}>
                            {thread.title}
                        </Typography>
                        <Typography variant="body2" color="text.secondary" component="div">
                            <AuthorLabel author={thread.author} /> • {formatDateTime(thread.created_at)}
                        </Typography>
                    </Box>
                    <Stack direction="row">
                        {course.is_teacher && (
                            <>
                                <Tooltip title={thread.pinned ? 'เลิกปักหมุด' : 'ปักหมุด'}>
                                    <IconButton size="small" color={thread.pinned ? 'warning' : 'default'} onClick={() => router.patch(base, { pinned: !thread.pinned }, opts)}>
                                        <PushPinOutlinedIcon fontSize="small" />
                                    </IconButton>
                                </Tooltip>
                                <Tooltip title={thread.locked ? 'เปิดให้ตอบ' : 'ปิดการตอบ'}>
                                    <IconButton size="small" onClick={() => router.patch(base, { locked: !thread.locked }, opts)}>
                                        {thread.locked ? <LockOutlinedIcon fontSize="small" /> : <LockOpenOutlinedIcon fontSize="small" />}
                                    </IconButton>
                                </Tooltip>
                            </>
                        )}
                        {thread.can_delete && (
                            <Tooltip title="ลบกระทู้">
                                <IconButton size="small" onClick={() => window.confirm('ลบกระทู้นี้และคำตอบทั้งหมด?') && router.delete(base)}>
                                    <DeleteOutlineIcon fontSize="small" />
                                </IconButton>
                            </Tooltip>
                        )}
                    </Stack>
                </Stack>
                <Box sx={{ mt: 2 }}>
                    <RichText text={thread.body} />
                </Box>
            </Paper>

            <Typography fontWeight={700} sx={{ mb: 1 }}>
                คำตอบ ({posts.length})
            </Typography>
            <Stack spacing={1.5} sx={{ mb: 3 }}>
                {posts.map((post) => (
                    <Paper
                        key={post.id}
                        variant="outlined"
                        sx={{ p: 2, borderRadius: 3, borderColor: post.author.role === 'teacher' ? 'primary.light' : undefined, bgcolor: post.author.role === 'teacher' ? 'action.hover' : undefined }}
                    >
                        <Stack direction="row" justifyContent="space-between" spacing={1}>
                            <Typography variant="body2" color="text.secondary" component="div">
                                <AuthorLabel author={post.author} /> • {formatDateTime(post.created_at)}
                            </Typography>
                            {post.can_delete && (
                                <IconButton
                                    size="small"
                                    aria-label="ลบข้อความ"
                                    onClick={() => window.confirm('ลบข้อความนี้?') && router.delete(`${base}/posts/${post.id}`, opts)}
                                >
                                    <DeleteOutlineIcon fontSize="small" />
                                </IconButton>
                            )}
                        </Stack>
                        <RichText text={post.body} />
                    </Paper>
                ))}
            </Stack>

            <Divider sx={{ mb: 2 }} id="reply" />
            {canReply ? (
                <form
                    onSubmit={(e) => {
                        e.preventDefault();
                        form.post(`${base}/reply`, { ...opts, onSuccess: () => form.reset() });
                    }}
                >
                    <Stack spacing={1.5}>
                        <TextField
                            label="ตอบกระทู้"
                            multiline
                            minRows={3}
                            value={form.data.body}
                            onChange={(e) => form.setData('body', e.target.value)}
                            error={!!form.errors.body}
                            helperText={form.errors.body}
                        />
                        <Button type="submit" variant="contained" disabled={form.processing || !form.data.body.trim()} sx={{ alignSelf: 'flex-end', borderRadius: 2 }}>
                            ส่งคำตอบ
                        </Button>
                    </Stack>
                </form>
            ) : (
                <Alert severity="info">{course.archived ? 'รายวิชานี้จบภาคเรียนแล้ว อ่านได้อย่างเดียว' : 'ครูปิดการตอบกระทู้นี้แล้ว'}</Alert>
            )}
        </AuthLayout>
    );
}
