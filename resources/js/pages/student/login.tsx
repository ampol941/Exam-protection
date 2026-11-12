import { Button, Link as MuiLink, TextField, Typography } from '@mui/material';
import { Link, useForm } from '@inertiajs/react';
import StudentAuthShell, { useBlockedByInAppBrowser } from '@/components/student/StudentAuthShell';

export default function StudentLogin() {
    const blocked = useBlockedByInAppBrowser();
    const form = useForm({ student_number: '', password: '' });

    return (
        <StudentAuthShell title="เข้าสู่ระบบ">
            <form
                onSubmit={(e) => {
                    e.preventDefault();
                    form.post('/student/login', { onFinish: () => form.reset('password') });
                }}
            >
                <TextField
                    label="เลขประจำตัวนักเรียน"
                    fullWidth
                    required
                    autoComplete="username"
                    inputProps={{ inputMode: 'numeric', pattern: '[0-9]*', maxLength: 20 }}
                    value={form.data.student_number}
                    onChange={(e) => form.setData('student_number', e.target.value.replace(/\D/g, ''))}
                    error={!!form.errors.student_number}
                    helperText={form.errors.student_number}
                    sx={{ mb: 2 }}
                />
                <TextField
                    label="รหัสผ่าน"
                    type="password"
                    fullWidth
                    required
                    autoComplete="current-password"
                    value={form.data.password}
                    onChange={(e) => form.setData('password', e.target.value)}
                    error={!!form.errors.password}
                    helperText={form.errors.password}
                    sx={{ mb: 2 }}
                />
                <Button
                    type="submit"
                    variant="contained"
                    size="large"
                    fullWidth
                    disabled={form.processing || blocked}
                    sx={{ py: 1.3, fontWeight: 600 }}
                >
                    {form.processing ? 'กำลังเข้าสู่ระบบ...' : 'เข้าสู่ระบบ'}
                </Button>
            </form>

            <Typography variant="body2" sx={{ mt: 3, textAlign: 'center' }}>
                ยังไม่มีบัญชี?{' '}
                <MuiLink component={Link} href="/student/register" fontWeight={600}>
                    สมัครสมาชิก
                </MuiLink>
            </Typography>
            <Typography variant="caption" color="text.secondary" component="p" sx={{ mt: 1, textAlign: 'center' }}>
                ลืมรหัสผ่าน ให้แจ้งครูหรือผู้ดูแลระบบเพื่อตั้งรหัสใหม่
            </Typography>
        </StudentAuthShell>
    );
}
