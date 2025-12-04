import { useState } from "react";
import {
    Box,
    Paper,
    Typography,
    TextField,
    Button,
    ToggleButtonGroup,
    ToggleButton,
    Alert
} from "@mui/material";
import { router, useForm } from '@inertiajs/react';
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
                {/* Header */}
                <Typography
                    variant="h5"
                    sx={{ fontWeight: 600, textAlign: "center" }}
                >
                    เข้าสู่ระบบ
                </Typography>

                <Box
                    component="img"
                    src="/logo.jpg"
                    alt="Logo"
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
                    sx={{
                        mt: 1,
                        mb: 3,
                        textAlign: "center",
                        color: "text.secondary",
                    }}
                >
                    ระบบทำข้อสอบออนไลน์ (EyeGuard)
                </Typography>

                    <>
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

                    </>
                <Button
                    type="submit"
                    variant="contained"
                    size="large"
                    fullWidth
                    sx={{ mt: 1, py: 1.3 }}
                >
                    เข้าสู่ระบบ
                </Button>

            </Paper>
        </Box>
    );
}
