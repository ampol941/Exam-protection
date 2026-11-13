import {
    Box,
    Paper,
    Typography,
    TextField,
    Button,
    Link,
    Divider
} from "@mui/material";
import { useForm } from '@inertiajs/react';
import { login } from '@/actions/App/Http/Controllers/AuthController';

export default function Login() {
    const form = useForm({
        email: "",
        password: "",
    });
    const handleLogin = () => {
        form.submit(login());
    };

    return (
        <Box
            component="form"
            onSubmit={(e) => {
                e.preventDefault();
                handleLogin();
            }}
            sx={{
                background: "#f6f6f6",
                minHeight: "100vh",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                px: 2,
            }}
        >
            <Paper
                sx={{
                    p: 4,
                    maxWidth: 420,
                    width: "100%",
                    borderRadius: 4,
                    boxShadow: "0 4px 10px rgba(0,0,0,0.1)",
                }}
            >

                <Typography
                    variant="h5"
                    sx={{ fontWeight: 600, textAlign: "center" }}
                >
                    เข้าสู่ระบบ
                </Typography>

                <Box
                    component="img"
                    src="/logo.jpg"
                    alt="FormGuard Logo"
                    sx={{
                        width: 90,
                        height: "auto",
                        display: "block",
                        mx: "auto",
                        mb: 2,
                        mt: 2
                    }}
                />

                <Typography
                    variant="h6"
                    sx={{
                        textAlign: "center",
                        fontWeight: 600,
                        color: "primary.main",
                    }}
                >
                    FormGuard
                </Typography>

                <Typography
                    sx={{
                        mt: 1,
                        mb: 2,
                        textAlign: "center",
                        color: "text.secondary",
                    }}
                >
                    ระบบทำข้อสอบออนไลน์ (EyeGuard)
                </Typography>


                <Box
                    sx={{
                        mb: 3,
                        p: 2,
                        bgcolor: "grey.100",
                        borderRadius: 2,
                    }}
                >
                    <Typography
                        variant="body2"
                        sx={{ textAlign: "center", color: "text.secondary" }}
                    >
                        FormGuard เป็นเว็บไซต์สำหรับจัดการและป้องกันการทุจริต การสอบออนไลน์
                        ช่วยให้การสอบมีสะดวกและน่าเชื่อถือมากยิ่งขึ้น
                    </Typography>
                </Box>

                <TextField
                    label="อีเมล"
                    type="email"
                    fullWidth
                    required
                    value={form.data.email}
                    error={!!form.errors.email}
                    helperText={form.errors.email}
                    onChange={(e) => form.setData('email', e.target.value)}
                    sx={{ mb: 2 }}
                />

                <TextField
                    label="รหัสผ่าน"
                    type="password"
                    fullWidth
                    required
                    value={form.data.password}
                    error={!!form.errors.password}
                    helperText={form.errors.password}
                    onChange={(e) => form.setData('password', e.target.value)}
                    sx={{ mb: 2 }}
                />

                <Button
                    type="submit"
                    variant="contained"
                    size="large"
                    fullWidth
                    sx={{ mt: 1, py: 1.3 }}
                >
                    เข้าสู่ระบบ
                </Button>


                <Divider sx={{ my: 3 }} />

                <Typography
                    variant="body2"
                    sx={{ textAlign: "center", color: "text.secondary", mb: 1 }}
                >
                    การเข้าสู่ระบบถือว่าคุณยอมรับ
                </Typography>

                <Box
                    sx={{
                        display: "flex",
                        justifyContent: "center",
                        gap: 2,
                        flexWrap: "wrap",
                    }}
                >
                    <Link
                        href="/student/login"
                        underline="hover"
                        sx={{ fontSize: 14, fontWeight: 600 }}
                    >
                        นักเรียนเข้าสู่ระบบที่นี่
                    </Link>
                    <Typography variant="body2" color="text.secondary">
                        |
                    </Typography>
                    <Link
                        href="/privacy-policy"
                        underline="hover"
                        sx={{ fontSize: 14 }}
                    >
                        นโยบายความเป็นส่วนตัว
                    </Link>
                    <Typography variant="body2" color="text.secondary">
                        |
                    </Typography>
                    <Link
                        href="/terms-of-service"
                        underline="hover"
                        sx={{ fontSize: 14 }}
                    >
                        ข้อกำหนดการใช้งาน
                    </Link>
                </Box>

                <Typography
                    variant="caption"
                    sx={{
                        display: "block",
                        textAlign: "center",
                        mt: 2,
                        color: "text.disabled",
                    }}
                >
                    © 2026 FormGuard. All rights reserved.
                </Typography>
            </Paper>
        </Box>
    );
}