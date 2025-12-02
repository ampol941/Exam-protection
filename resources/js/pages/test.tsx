import { useEffect, useState } from "react";
import {
    Button,
    Typography,
    Box,
    RadioGroup,
    FormControlLabel,
    Radio,
    TextField,
    Snackbar,
    Alert,
    Paper,
    Divider
} from "@mui/material";
import { detectIncognito } from "detectincognitojs";



// ฟังก์ชันสลับลำดับ
const shuffle = (arr: any[]) => arr.sort(() => Math.random() - 0.5);

// QUESTION BANK แบบง่าย ๆ
const ORIGINAL_QUESTIONS = [
    {
        id: 1,
        type: "choice",
        question: "สัตว์ชนิดใดมีหัวใจ 4 ห้อง?",
        choices: ["สุนัข", "งู", "ปลา", "นก"],
    },
    {
        id: 2,
        type: "choice",
        question: "ประเทศไทยตั้งอยู่ในทวีปใด?",
        choices: ["เอเชีย", "ยุโรป", "แอฟริกา", "อเมริกาใต้"],
    },
    {
        id: 3,
        type: "choice",
        question: "ข้อใดคือสีปฐมภูมิ?",
        choices: ["แดง", "ดำ", "ขาว", "น้ำตาล"],
    },
    {
        id: 4,
        type: "choice",
        question: "1 กิโลกรัมเท่ากับกี่กรัม?",
        choices: ["10 กรัม", "100 กรัม", "1000 กรัม", "10000 กรัม"],
    },
    {
        id: 5,
        type: "choice",
        question: "ข้อใดคือดาวเคราะห์?",
        choices: ["ดวงอาทิตย์", "ดวงจันทร์", "ดาวอังคาร", "ดาวเหนือ"],
    },
    {
        id: 6,
        type: "text",
        question: "จงเขียนชื่อจังหวัดที่คุณเกิด",
    },
    {
        id: 7,
        type: "text",
        question: "อธิบายว่าทำไมต้องมีการสอบ?",
    },
    {
        id: 8,
        type: "choice",
        question: "ระบบปฏิบัติการใดเป็นโอเพนซอร์ส?",
        choices: ["Windows", "macOS", "Linux", "iOS"],
    },
    {
        id: 9,
        type: "choice",
        question: "น้ำมีจุดเดือดที่อุณหภูมิเท่าใด?",
        choices: ["0°C", "50°C", "100°C", "120°C"],
    },
    {
        id: 10,
        type: "text",
        question: "จงอธิบายประโยชน์ของการออกกำลังกาย",
    },
];


export default function Test() {
    const params = new URLSearchParams(window.location.search);
    const fname = params.get("fname");
    const [isPrivate, setIsPrivate] = useState(false);
    const [show, setShow] = useState(false);
    const [answers, setAnswers] = useState<any>({});
    const [questions, setQuestions] = useState<any[]>([]);
    const [snack, setSnack] = useState({ open: false, type: "info", message: "" });

    const openSnack = (type: any, msg: string) => {
        setSnack({ open: true, type, message: msg });
    };

    const resetExam = () => {
        setAnswers({});
        setShow(false);
        openSnack("warning", "ตรวจพบการออกเต็มจอ — คำตอบถูกล้างแล้ว");
    };

    const startExam = () => {
        if (!isPrivate) {
            openSnack("error", "กรุณาเปิดโหมดไม่ระบุตัวตน");
            return;
        }
        const shuffled = shuffle([...ORIGINAL_QUESTIONS]).map((q) => ({
            ...q,
            choices: q.choices ? shuffle([...q.choices]) : undefined,
        }));
        setQuestions(shuffled);

        const elem = document.documentElement;
        elem.requestFullscreen?.();

        setShow(true);
        openSnack("success", "เข้าสู่โหมดทำข้อสอบ");
    };

    detectIncognito().then((result) => {
        console.log(result.browserName, result.isPrivate);
        setIsPrivate(result.isPrivate);
    });

    useEffect(() => {
        const handleFullscreenChange = () => {
            if (!document.fullscreenElement) resetExam();
        };
        const handleVisibilityChange = () => {
            if (document.visibilityState === "hidden") {
                openSnack("warning", "ตรวจพบการปิดเว็บ!");
            } else if (document.visibilityState === "visible") {
                openSnack("info", "เปิดเว็บกลับมา!");
            }
        };

        const preventDefaultAction = (e: Event) => {
            e.preventDefault();
        };

        const handleContextMenu = (e: MouseEvent) => {
            e.preventDefault();
            openSnack("warning", "ห้ามคลิกขวา!");
        };

        const handleKeyDown = (e: KeyboardEvent) => {
            if (
                e.key === "F12" ||
                (e.ctrlKey && e.shiftKey && ["I", "J", "C"].includes(e.key)) ||
                e.ctrlKey
            ) {
                e.preventDefault();
                openSnack("error", "กดปุ่มต้องห้าม!");
            }
        };

        document.addEventListener("visibilitychange", handleVisibilityChange);
        document.addEventListener("selectstart", preventDefaultAction);
        document.addEventListener("contextmenu", handleContextMenu);
        document.addEventListener("keydown", handleKeyDown);
        document.addEventListener("fullscreenchange", handleFullscreenChange);
        return () =>
            document.removeEventListener("fullscreenchange", handleFullscreenChange);
            document.removeEventListener("visibilitychange", handleVisibilityChange);
            document.removeEventListener("selectstart", preventDefaultAction);
            document.removeEventListener("contextmenu", handleContextMenu);
            document.removeEventListener("keydown", handleKeyDown);
    }, []);

    return (
        <Box sx={{ background: "#f6f6f6", minHeight: "100vh", pb: 10 }}>
            {/* Header */}
            <Paper
                sx={{
                    p: 4,
                    m: 2,
                    borderRadius: "12px",
                    position: "relative",
                    boxShadow: "0 2px 6px rgba(0,0,0,0.15)",
                }}
            >
                <Box
                    sx={{
                        height: 10,
                        width: "100%",
                        position: "absolute",
                        top: 0,
                        left: 0,
                        background: "linear-gradient(90deg, #673ab7, #3f51b5)",
                        borderRadius: "12px 12px 0 0",
                    }}
                />

                <Box sx={{ mt: 1 }}>
                    <Typography sx={{ fontSize: "1.8rem", fontWeight: 600 }}>
                        แบบฟอร์มทำข้อสอบ
                    </Typography>

                    <Typography sx={{ mt: 1, color: "#5f6368" }}>
                        จำนวนข้อสอบทั้งหมด: <b>{ORIGINAL_QUESTIONS.length} ข้อ</b>
                    </Typography>
                </Box>
            </Paper>

            {/* ปุ่มเริ่มทำ */}
            {!show && (
                <Box textAlign="center" sx={{ mt: 3 }}>
                    <Button variant="contained" size="large" onClick={startExam}>
                        ▸ เริ่มทำข้อสอบ
                    </Button>
                </Box>
            )}

            {/* ข้อสอบจริง */}
            {show && (
                <Box sx={{ maxWidth: 700, mx: "auto", mt: 4, px: 2 }}>
                    {questions.map((q, index) => (
                        <Paper key={q.id} sx={{ p: 4, borderRadius: 4, mb: 3 }}>
                            <Typography variant="h5" fontWeight="bold">
                                {index + 1}. {q.question}
                            </Typography>

                            {q.type === "choice" && (
                                <RadioGroup
                                    value={answers[q.id] || ""}
                                    onChange={(e) =>
                                        setAnswers({ ...answers, [q.id]: e.target.value })
                                    }
                                    sx={{ mt: 2 }}
                                >
                                    {q.choices!.map((c: string) => (
                                        <FormControlLabel
                                            key={c}
                                            value={c}
                                            control={<Radio />}
                                            label={c}
                                        />
                                    ))}
                                </RadioGroup>
                            )}

                            {q.type === "text" && (
                                <TextField
                                    fullWidth
                                    sx={{ mt: 2 }}
                                    placeholder="พิมพ์คำตอบที่นี่"
                                    value={answers[q.id] || ""}
                                    onChange={(e) =>
                                        setAnswers({ ...answers, [q.id]: e.target.value })
                                    }
                                />
                            )}
                        </Paper>
                    ))}

                    <Button variant="contained" color="success" fullWidth size="large">
                        ส่งคำตอบ
                    </Button>
                </Box>
            )}

            {/* Snackbar */}
            <Snackbar
                open={snack.open}
                autoHideDuration={3000}
                onClose={() => setSnack({ ...snack, open: false })}
                anchorOrigin={{ vertical: "top", horizontal: "center" }}
            >
                <Alert severity={snack.type as any} variant="filled">
                    {snack.message}
                </Alert>
            </Snackbar>
        </Box>
    );
}
