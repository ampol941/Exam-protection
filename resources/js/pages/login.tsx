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
import { router } from "@inertiajs/react";

export default function Login() {
    const [role, setRole] = useState("student");
    const [studentId, setStudentId] = useState("");
    const [birthday, setBirthday] = useState("");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");

    function handleLogin(e) {
        e.preventDefault();

        if (role === "student") {
            router.post("/login/student", {
                student_id: studentId,
                birthday,
            });
        } else {
            router.post("/login/teacher", {
                email,
                password,
            });
        }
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


                {/* Switch Role */}
                <ToggleButtonGroup
                    value={role}
                    exclusive
                    fullWidth
                    onChange={(e, val) => val && setRole(val)}
                    sx={{ mb: 3 }}
                >
                    <ToggleButton
                        value="student"
                        sx={{
                            fontWeight: 600,
                            color: "#333",
                            borderColor: "#bbb",
                            "&.Mui-selected": {
                                backgroundColor: "#673ab7",
                                color: "white",
                                "&:hover": {
                                    backgroundColor: "#5e35b1",
                                }
                            },
                            "&:hover": {
                                backgroundColor: "#eee"
                            }
                        }}
                    >
                        นักเรียน
                    </ToggleButton>

                    <ToggleButton
                        value="teacher"
                        sx={{
                            fontWeight: 600,
                            color: "#333",
                            borderColor: "#bbb",
                            "&.Mui-selected": {
                                backgroundColor: "#673ab7",
                                color: "white",
                                "&:hover": {
                                    backgroundColor: "#5e35b1",
                                }
                            },
                            "&:hover": {
                                backgroundColor: "#eee"
                            }
                        }}
                    >
                        ครู
                    </ToggleButton>
                </ToggleButtonGroup>


                {/* Login Form */}
                <form onSubmit={handleLogin}>
                    {role === "student" ? (
                        <>
                            <TextField
                                label="รหัสประจำตัวนักเรียน"
                                fullWidth
                                required
                                value={studentId}
                                onChange={(e) => setStudentId(e.target.value)}
                                sx={{ mb: 2 }}
                            />

                            <TextField
                                label="วันเกิด (วัน/เดือน/ปี)"
                                placeholder="เช่น 12/05/2551"
                                fullWidth
                                required
                                value={birthday}
                                onChange={(e) => setBirthday(e.target.value)}
                                sx={{ mb: 2 }}
                            />

                            {/*<Alert severity="info" sx={{ mb: 3 }}>*/}
                            {/*    นักเรียนเข้าสู่ระบบด้วย*/}
                            {/*    <br />*/}
                            {/*    <b>รหัสประจำตัว</b>*/}
                            {/*    <br />*/}
                            {/*    <b>วันเกิด (วัน/เดือน/ปี)</b>*/}


                            {/*</Alert>*/}
                        </>
                    ) : (
                        <>
                            <TextField
                                label="อีเมล"
                                type="email"
                                fullWidth
                                required
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                sx={{ mb: 2 }}
                            />

                            <TextField
                                label="รหัสผ่าน"
                                type="password"
                                fullWidth
                                required
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                sx={{ mb: 2 }}
                            />

                            {/*<Alert severity="info" sx={{ mb: 3 }}>*/}
                            {/*    ครูเข้าสู่ระบบด้วย <b>อีเมล</b> และ <b>รหัสผ่าน</b>*/}
                            {/*    เพื่อเข้าหน้าจัดการข้อสอบและดูสถานะการทำข้อสอบแบบเรียลไทม์*/}
                            {/*</Alert>*/}
                        </>
                    )}

                    <Button
                        type="submit"
                        variant="contained"
                        size="large"
                        fullWidth
                        sx={{ mt: 1, py: 1.3 }}
                    >
                        เข้าสู่ระบบ
                    </Button>
                </form>
            </Paper>
        </Box>
    );
}
