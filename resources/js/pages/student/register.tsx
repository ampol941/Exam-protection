import { Alert, Button, Link as MuiLink, MenuItem, Stack, TextField, Typography } from '@mui/material';
import { Link, useForm } from '@inertiajs/react';
import StudentAuthShell, { useBlockedByInAppBrowser } from '@/components/student/StudentAuthShell';

type Classroom = { id: number; name: string; room: string; label: string };

const MIN_DIGITS = 11;

export default function StudentRegister({ classrooms }: { classrooms: Classroom[] }) {
    const blocked = useBlockedByInAppBrowser();
    const form = useForm({
        student_number: '',
        first_name: '',
        last_name: '',
        classroom_id: '' as number | '',
        password: '',
        password_confirmation: '',
    });

    const digits = form.data.student_number.length;
    const numberHint =
        digits === 0 ? `ตัวเลขอย่างน้อย ${MIN_DIGITS} หลัก` : digits < MIN_DIGITS ? `ยังขาดอีก ${MIN_DIGITS - digits} หลัก` : `ครบ ${digits} หลัก`;
    const nameError = (value: string) => (/\d/.test(value) ? 'ต้องไม่มีตัวเลข' : undefined);
    const mismatch = form.data.password_confirmation !== '' && form.data.password !== form.data.password_confirmation;

    return (
        <StudentAuthShell title="สมัครสมาชิก">
            {classrooms.length === 0 && (
                <Alert severity="warning" sx={{ mb: 2 }}>
                    ยังไม่มีชั้นเรียนในระบบ กรุณาแจ้งครูให้เพิ่มชั้นเรียนก่อน
                </Alert>
            )}

            <Alert severity="info" sx={{ mb: 2 }}>
                ถ้าวิทยาลัยนำเข้ารายชื่อไว้แล้ว ให้กรอกเลขประจำตัวและชื่อ-นามสกุลให้ตรงกับทะเบียน แล้วตั้งรหัสผ่าน ไม่ต้องเลือกชั้นเรียน
            </Alert>

            <form
                onSubmit={(e) => {
                    e.preventDefault();
                    form.post('/student/register', { onFinish: () => form.reset('password', 'password_confirmation') });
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
                    helperText={form.errors.student_number || numberHint}
                    sx={{ mb: 2 }}
                />
                <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ mb: 2 }}>
                    <TextField
                        label="ชื่อ"
                        fullWidth
                        required
                        autoComplete="given-name"
                        value={form.data.first_name}
                        onChange={(e) => form.setData('first_name', e.target.value)}
                        error={!!form.errors.first_name || !!nameError(form.data.first_name)}
                        helperText={form.errors.first_name || nameError(form.data.first_name)}
                    />
                    <TextField
                        label="นามสกุล"
                        fullWidth
                        required
                        autoComplete="family-name"
                        value={form.data.last_name}
                        onChange={(e) => form.setData('last_name', e.target.value)}
                        error={!!form.errors.last_name || !!nameError(form.data.last_name)}
                        helperText={form.errors.last_name || nameError(form.data.last_name)}
                    />
                </Stack>
                <TextField
                    select
                    label="ชั้นเรียน"
                    fullWidth
                    value={form.data.classroom_id}
                    onChange={(e) => form.setData('classroom_id', Number(e.target.value))}
                    error={!!form.errors.classroom_id}
                    helperText={form.errors.classroom_id || 'ไม่ต้องเลือกถ้าวิทยาลัยนำเข้ารายชื่อไว้แล้ว ไม่พบชั้นของคุณ ให้แจ้งครู'}
                    sx={{ mb: 2 }}
                >
                    {classrooms.map((c) => (
                        <MenuItem key={c.id} value={c.id}>
                            {c.label}
                        </MenuItem>
                    ))}
                </TextField>
                <TextField
                    label="ตั้งรหัสผ่าน"
                    type="password"
                    fullWidth
                    required
                    autoComplete="new-password"
                    value={form.data.password}
                    onChange={(e) => form.setData('password', e.target.value)}
                    error={!!form.errors.password}
                    helperText={form.errors.password || 'อย่างน้อย 8 ตัวอักษร'}
                    sx={{ mb: 2 }}
                />
                <TextField
                    label="ยืนยันรหัสผ่าน"
                    type="password"
                    fullWidth
                    required
                    autoComplete="new-password"
                    value={form.data.password_confirmation}
                    onChange={(e) => form.setData('password_confirmation', e.target.value)}
                    error={mismatch}
                    helperText={mismatch ? 'รหัสผ่านไม่ตรงกัน' : ' '}
                    sx={{ mb: 1 }}
                />
                <Button
                    type="submit"
                    variant="contained"
                    size="large"
                    fullWidth
                    disabled={form.processing || blocked || digits < MIN_DIGITS || mismatch}
                    sx={{ py: 1.3, fontWeight: 600 }}
                >
                    {form.processing ? 'กำลังสมัคร...' : 'สมัครสมาชิก'}
                </Button>
            </form>

            <Typography variant="body2" sx={{ mt: 3, textAlign: 'center' }}>
                มีบัญชีแล้ว?{' '}
                <MuiLink component={Link} href="/student/login" fontWeight={600}>
                    เข้าสู่ระบบ
                </MuiLink>
            </Typography>
        </StudentAuthShell>
    );
}
