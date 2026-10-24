import { Box, Button, Paper, TextField, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
import { useState } from 'react';
import { router, useForm } from '@inertiajs/react';
import { storeJoin } from '@/actions/App/Http/Controllers/ExamController';
export default function Join({ exam }) {
    console.log(exam);
    const form = useForm({
        name: "",
        number: "",
        room: "",
    });

    function handleLogin(e) {
        e.preventDefault();

        form.post(storeJoin(exam.id).url)
        console.log("Form submitted:", form.data);
    }

    return (
        <Box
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
                    เข้าร่วมทำแบบทดสอบ
                </Typography>
                <Typography
                    variant="h6"
                    sx={{ fontWeight: 600, textAlign: "center" }}
                >
                    ({exam.title})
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



                <form onSubmit={handleLogin}>
                    <>
                        <TextField
                            label="ชื่อ-นามสกุล"
                            fullWidth
                            required
                            value={form.data.name}
                            error={!!form.errors.name}
                            helperText={form.errors.name}
                            onChange={(e) => form.setData("name", e.target.value)}
                            sx={{ mb: 2 }}
                        />

                        <TextField
                            label="รหัสประจำตัวนักเรียน"
                            fullWidth
                            required
                            error={!!form.errors.number}
                            helperText={form.errors.number}
                            value={form.data.number}
                            inputProps={{ minLength: 11, maxLength: 11 }}
                            onChange={(e) => form.setData("number", e.target.value)}
                            sx={{ mb: 2 }}
                        />

                        <TextField
                            label="ห้อง"
                            placeholder="ชพค. 3/1"
                            fullWidth
                            required
                            error={!!form.errors.room}
                            helperText={form.errors.room}
                            value={form.data.room}
                            onChange={(e) => form.setData("room", e.target.value)}
                            sx={{ mb: 2 }}
                        />

                    </>

                    <Button
                        type="submit"
                        variant="contained"
                        size="large"
                        fullWidth
                        sx={{ mt: 1, py: 1.3 }}
                        disabled={form.processing}
                    >
                        {form.processing ? "กำลังเข้าร่วม..." : "เข้าร่วม"}
                    </Button>
                </form>
            </Paper>
        </Box>
    )
}
