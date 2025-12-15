import AuthLayout from "@/layouts/AuthLayout";
import { usePage, useForm } from "@inertiajs/react";
import {
    Container,
    Paper,
    Typography,
    TextField,
    Button,
    Divider,
    Stack,
    Tabs,
    Tab,
    Box
} from "@mui/material";
import { useState } from "react";
import { updateProfile } from "@/actions/App/Http/Controllers/AuthController";
import { changePassword } from "@/actions/App/Http/Controllers/AuthController";
export default function Profile() {
    const { auth } = usePage().props;
    const user = auth.user;

    const [tab, setTab] = useState(0);

    // ====== ฟอร์มชื่อ + อีเมล ======
    const profileForm = useForm({
        name: user.name || "",
        email: user.email || "",
    });

    // ====== ฟอร์มรหัสผ่าน ======
    const passwordForm = useForm({
        current_password: "",
        password: "",
        password_confirmation: "",
    });

    const submitProfile = (e) => {
        e.preventDefault();
        profileForm.put(updateProfile().url);
    };

    const submitPassword = (e) => {
        e.preventDefault();

        passwordForm.put(changePassword().url, {
            onSuccess: () => passwordForm.reset(),
        });
    };


    return (
        <AuthLayout>
            <Container maxWidth="sm" sx={{ mt: 4 }}>
                <Paper elevation={3} sx={{ p: 4 }}>
                    <Typography variant="h5" fontWeight="bold" gutterBottom>
                        แก้ไขโปรไฟล์
                    </Typography>

                    <Tabs
                        value={tab}
                        onChange={(_, v) => setTab(v)}
                        sx={{ mb: 3 }}
                    >
                        <Tab label="ข้อมูลส่วนตัว" />
                        <Tab label="เปลี่ยนรหัสผ่าน" />
                    </Tabs>

                    {/* ================= TAB 1 ================= */}
                    {tab === 0 && (
                        <Box component="form" onSubmit={submitProfile}>
                            <Stack spacing={2}>
                                <TextField
                                    label="ชื่อ"
                                    value={profileForm.data.name}
                                    onChange={(e) =>
                                        profileForm.setData("name", e.target.value)
                                    }
                                    error={!!profileForm.errors.name}
                                    helperText={profileForm.errors.name}
                                    fullWidth
                                />

                                <TextField
                                    label="อีเมล"
                                    type="email"
                                    value={profileForm.data.email}
                                    onChange={(e) =>
                                        profileForm.setData("email", e.target.value)
                                    }
                                    error={!!profileForm.errors.email}
                                    helperText={profileForm.errors.email}
                                    fullWidth
                                />

                                <Button
                                    type="submit"
                                    variant="contained"
                                    disabled={profileForm.processing}
                                >
                                    บันทึกข้อมูล
                                </Button>
                            </Stack>
                        </Box>
                    )}

                    {/* ================= TAB 2 ================= */}
                    {tab === 1 && (
                        <Box component="form" onSubmit={submitPassword}>
                            <Stack spacing={2}>
                                <TextField
                                    label="รหัสผ่านปัจจุบัน"
                                    type="password"
                                    value={passwordForm.data.current_password}
                                    onChange={(e) =>
                                        passwordForm.setData(
                                            "current_password",
                                            e.target.value
                                        )
                                    }
                                    error={!!passwordForm.errors.current_password}
                                    helperText={passwordForm.errors.current_password}
                                    fullWidth
                                />

                                <TextField
                                    label="รหัสผ่านใหม่"
                                    type="password"
                                    value={passwordForm.data.password}
                                    onChange={(e) =>
                                        passwordForm.setData("password", e.target.value)
                                    }
                                    error={!!passwordForm.errors.password}
                                    helperText={passwordForm.errors.password}
                                    fullWidth
                                />

                                <TextField
                                    label="ยืนยันรหัสผ่านใหม่"
                                    type="password"
                                    value={passwordForm.data.password_confirmation}
                                    onChange={(e) =>
                                        passwordForm.setData(
                                            "password_confirmation",
                                            e.target.value
                                        )
                                    }
                                    fullWidth
                                />

                                <Button
                                    type="submit"
                                    variant="contained"
                                    color="warning"
                                    disabled={passwordForm.processing}
                                >
                                    เปลี่ยนรหัสผ่าน
                                </Button>
                            </Stack>
                        </Box>
                    )}
                </Paper>
            </Container>
        </AuthLayout>
    );
}
