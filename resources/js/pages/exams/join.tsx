import {
    Box,
    Button,
    Paper,
    TextField,
    Typography,
    InputAdornment,
} from '@mui/material';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import ErrorOutlineIcon from '@mui/icons-material/ErrorOutline';
import { useState } from 'react';
import { useForm } from '@inertiajs/react';
import { storeJoin } from '@/actions/App/Http/Controllers/ExamController';
import InAppBrowserGuard from '@/components/exams/InAppBrowserGuard';
import { useInAppBrowser } from '@/lib/inAppBrowser';

export default function Join({ exam }) {
    const form = useForm({
        name: "",
        number: "",
        room: "",
    });

    // เปิดผ่าน Messenger / LINE: ห้ามลงทะเบียน (เซสชันจะติดอยู่ในเบราว์เซอร์ของแอป
    // ทำให้เปิดต่อใน Chrome/Safari ไม่ได้ เพราะรหัสนักเรียนถูกใช้ไปแล้ว)
    const inAppBrowser = useInAppBrowser();

    const [numberWarning, setNumberWarning] = useState<string | null>(null);
    const [nameWarning, setNameWarning] = useState<string | null>(null);
    const [shake, setShake] = useState(false);

    function triggerShake() {
        setShake(true);
        setTimeout(() => setShake(false), 400);
    }

    function handleLogin(e: React.FormEvent) {
        e.preventDefault();

        if (inAppBrowser) return;

        // ตรวจสอบความถูกต้องเบื้องต้นก่อนส่ง
        if (!form.data.number || !/^[0-9]+$/.test(form.data.number)) {
            setNumberWarning("❌ กรุณากรอกรหัสประจำตัวเป็นตัวเลขเท่านั้น");
            triggerShake();
            return;
        }

        if (form.data.number.length < 11) {
            setNumberWarning(`❌ รหัสประจำตัวต้องมีอย่างน้อย 11 หลัก (ปัจจุบันมี ${form.data.number.length} หลัก)`);
            triggerShake();
            return;
        }

        form.post(storeJoin(exam.id).url);
    }

    const handleNumberKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
        // อนุญาตปุ่มควบคุมพื้นฐาน (Backspace, Delete, Tab, Escape, Enter, ลูกศร)
        if (
            [
                "Backspace",
                "Delete",
                "Tab",
                "Escape",
                "Enter",
                "ArrowLeft",
                "ArrowRight",
                "ArrowUp",
                "ArrowDown",
                "Home",
                "End",
            ].includes(e.key)
        ) {
            return;
        }

        // อนุญาตคีย์ลัด Ctrl/Cmd (Copy, Paste, Cut, Select All)
        if ((e.ctrlKey || e.metaKey) && ["a", "c", "v", "x"].includes(e.key.toLowerCase())) {
            return;
        }

        // หากผู้ใช้กดตัวอักษรหรือสัญลักษณ์ที่ไม่ใช่ 0-9 ให้ปฏิเสธและแจ้งเตือนทันที!
        if (!/^[0-9]$/.test(e.key)) {
            e.preventDefault();
            setNumberWarning("❌ ไม่อนุญาตให้พิมพ์ตัวอักษรหรือสัญลักษณ์! กรุณากรอกเฉพาะตัวเลข 0-9 เท่านั้น");
            triggerShake();
        }
    };

    const handleNumberChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const rawValue = e.target.value;
        const digitsOnly = rawValue.replace(/\D/g, "");

        if (rawValue !== digitsOnly) {
            setNumberWarning("⚠️ ระบบตัดตัวอักษรที่ไม่ใช่ตัวเลขออกให้อัตโนมัติ (กรอกได้เฉพาะตัวเลข)");
            triggerShake();
        } else if (digitsOnly.length > 0 && digitsOnly.length < 11) {
            setNumberWarning(`⚠️ รหัสประจำตัวต้องมีอย่างน้อย 11 หลัก (พิมพ์แล้ว ${digitsOnly.length}/11 หลัก)`);
        } else {
            setNumberWarning(null);
        }

        form.setData("number", digitsOnly);
    };

    const handleNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const val = e.target.value;
        if (/\d/.test(val)) {
            setNameWarning("⚠️ ชื่อ-นามสกุล ไม่ควรมีตัวเลข");
        } else {
            setNameWarning(null);
        }
        form.setData("name", val);
    };

    const isNumberValid = form.data.number.length >= 11 && !numberWarning && /^[0-9]+$/.test(form.data.number);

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
                        mt: 2,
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
                    <TextField
                        label="ชื่อ-นามสกุล"
                        fullWidth
                        required
                        value={form.data.name}
                        error={!!form.errors.name || !!nameWarning}
                        helperText={form.errors.name || nameWarning}
                        FormHelperTextProps={{
                            sx: {
                                fontWeight: (form.errors.name || nameWarning) ? 600 : 400,
                                color: (form.errors.name || nameWarning) ? "error.main" : "text.secondary",
                            },
                        }}
                        onChange={handleNameChange}
                        sx={{ mb: 2 }}
                    />

                    <TextField
                        label="รหัสประจำตัวนักเรียน"
                        placeholder="กรอกตัวเลขอย่างน้อย 11 หลัก (เช่น 12345678901)"
                        fullWidth
                        required
                        error={!!form.errors.number || !!numberWarning}
                        helperText={
                            form.errors.number
                                ? form.errors.number
                                : numberWarning
                                ? numberWarning
                                : isNumberValid
                                ? `✅ รหัสถูกต้อง (${form.data.number.length} หลัก พร้อมใช้งาน)`
                                : "กรอกเฉพาะตัวเลขอย่างน้อย 11 หลัก"
                        }
                        FormHelperTextProps={{
                            sx: {
                                fontWeight: (form.errors.number || numberWarning) ? 600 : 400,
                                color: (form.errors.number || numberWarning)
                                    ? "error.main"
                                    : isNumberValid
                                    ? "success.main"
                                    : "text.secondary",
                                fontSize: "0.82rem",
                                transition: "all 0.2s ease",
                            },
                        }}
                        value={form.data.number}
                        inputProps={{
                            inputMode: "numeric",
                            pattern: "[0-9]*",
                            maxLength: 20,
                        }}
                        onKeyDown={handleNumberKeyDown}
                        onChange={handleNumberChange}
                        InputProps={{
                            endAdornment: (
                                <InputAdornment position="end">
                                    {(form.errors.number || numberWarning) && (
                                        <ErrorOutlineIcon color="error" fontSize="small" />
                                    )}
                                    {isNumberValid && (
                                        <CheckCircleOutlineIcon color="success" fontSize="small" />
                                    )}
                                </InputAdornment>
                            ),
                        }}
                        sx={{
                            mb: 2,
                            animation: shake ? "shake 0.35s ease-in-out" : "none",
                            "@keyframes shake": {
                                "0%, 100%": { transform: "translateX(0)" },
                                "20%, 60%": { transform: "translateX(-6px)" },
                                "40%, 80%": { transform: "translateX(6px)" },
                            },
                        }}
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

                    <Button
                        type="submit"
                        variant="contained"
                        size="large"
                        fullWidth
                        sx={{ mt: 1, py: 1.3, fontWeight: 600, fontSize: "1rem" }}
                        disabled={form.processing || !isNumberValid || !!inAppBrowser}
                    >
                        {form.processing ? "กำลังเข้าร่วม..." : "เข้าร่วม"}
                    </Button>
                </form>
            </Paper>

            <InAppBrowserGuard kind={inAppBrowser} />
        </Box>
    );
}
