import {
    Alert,
    Backdrop,
    Box,
    Button,
    CircularProgress,
    FormControlLabel,
    Paper,
    Radio,
    RadioGroup,
    Snackbar,
    TextField,
    Typography,
} from '@mui/material';
import { useEffect, useRef, useState } from 'react';
import { router, useForm, usePage } from '@inertiajs/react';
import { UAParser } from 'ua-parser-js';
import { submitExam, startExam, cheat } from '@/actions/App/Http/Controllers/ExamController';
import ExamTimer from '@/components/exams/Timer';

export default function Show({ exam, questions, questions_count }) {
    const { auth } = usePage().props;
    const { errors } = usePage().props;
    // ---------- Exam UI State ----------
    const [show, setShow] = useState(false);
    const [cheatPause, setCheatPause] = useState(false);

    const endsAtRef = useRef(
        new Date(exam.end_date.replace(" ", "T")).getTime()
    );

    const totalDurationRef = useRef(
        endsAtRef.current - new Date(exam.start_date.replace(" ", "T")).getTime()
    );

    const [timeLeft, setTimeLeft] = useState<number | null>(null);


    useEffect(() => {
        if (!show) return;

        // sync ครั้งแรก
        setTimeLeft(Math.max(0, endsAtRef.current - Date.now()));

        const interval = setInterval(() => {
            setTimeLeft(prev => {
                const next = Math.max(0, endsAtRef.current - Date.now());
                return next;
            });
        }, 1000);

        return () => clearInterval(interval);
    }, [show]);

    const danger =
        timeLeft !== null &&
        timeLeft <= totalDurationRef.current * 0.2;

    const hours = timeLeft ? Math.floor(timeLeft / (1000 * 60 * 60)) : 0;
    const minutes = timeLeft ? Math.floor((timeLeft % (1000 * 60 * 60)) / (1000 * 60)) : 0;
    const seconds = timeLeft ? Math.floor((timeLeft % (1000 * 60)) / 1000) : 0;


    // ---------- Form Only Used for Submit ----------
    const { data, setData, post } = useForm({
        answers: {},   // final submit only
    });
    const parser = new UAParser();
    const result = parser.getResult();
    // ---------- Auto Save State ----------
    const [saveStatus, setSaveStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
    const answersRef = useRef({});     // always latest value (fix stale state)
    const saveTimer = useRef<any>(null);

    // Local state used for rendering UI
    const [answers, setAnswers] = useState({});

    // ---------- Auto Save ----------
    const autoSave = (qid: string, choiceId: string) => {
        // update UI state
        setAnswers(prev => {
            const updated = { ...prev, [qid]: choiceId };
            answersRef.current = updated;          // sync snapshot
            return updated;
        });

        setSaveStatus("saving");
        clearTimeout(saveTimer.current);

        saveTimer.current = setTimeout(() => {
            router.post(
                `/exams/${exam.id}/autosave`,
                { answers: answersRef.current },
                {
                    preserveState: true,
                    preserveScroll: true,
                    onSuccess: () => setSaveStatus("saved"),
                    onError: () => setSaveStatus("error"),
                }
            );
        }, 500);
    };
    useEffect(() => {
        const restored = {};
        if (!questions || questions?.length === 0) return
        questions.forEach(q => {
            if (q.answer_choice) {
                restored[q.id] = q.answer_choice;
                answersRef.current[q.id] = q.answer_choice;
            }
        });
        setAnswers(restored);
    }, [questions]);


    // ---------- Start Exam ----------
    const handleStartExam = () => {
        document.documentElement.requestFullscreen?.();

        router.post(startExam(exam.id).url, {}, {
            preserveState: true,
            onSuccess: () => setShow(true),
        });
    };

    // ---------- Submit ----------
    const handleSubmit = () => {
        setData("answers", answersRef.current);
        post(submitExam(exam.id).url, {
            preserveScroll: true,
        });
    };

    // ---------- Cheat Detection ----------
    const reportCheat = (type: string) => {
        router.post(cheat(exam.id).url, { type });
        setCheatPause(true);

    };

    useEffect(() => {
        if (auth?.student?.status === 'paused') setCheatPause(true);
    }, []);

    // เมื่อ cheatPause เปิด — lock scroll
    useEffect(() => {
        document.body.style.overflow = cheatPause ? "hidden" : "auto";
        return () => { document.body.style.overflow = "auto"; };
    }, [cheatPause]);

    useEffect(() => {
        console.log('test')
        if (!show) return;
        console.log('show')
        const onFull = () => !document.fullscreenElement && reportCheat("exit_fullscreen");
        const onTab = () => document.visibilityState === "hidden" && reportCheat("tab_switch");

        const blockDevtools = (e: KeyboardEvent) => {
            if (e.key === "F12" || (e.ctrlKey && e.shiftKey && ["I", "J", "C"].includes(e.key))) {
                e.preventDefault();
            }
        };

        const onResize = () => {

            const widthRatio = window.innerWidth / screen.width;
            const heightRatio = window.innerHeight / screen.height;
            if (result.device.type == "tablet" && widthRatio <= 0.8) {
                console.log('cheat')
                reportCheat("screen_resize_split");
            }
            if (result.device.type == "mobile" && heightRatio <= 0.5) {
                console.log('cheat')
                reportCheat("screen_resize_split");
            }
        };
        onResize();

        const preventDefaultAction = (e) => e.preventDefault();
        const handleContextMenu = (e) => e.preventDefault();

        document.addEventListener("visibilitychange", onTab);
        document.addEventListener("fullscreenchange", onFull);
        document.addEventListener("keydown", blockDevtools);
        document.addEventListener("contextmenu", handleContextMenu);

        document.addEventListener("selectstart", preventDefaultAction);
        document.addEventListener("copy", preventDefaultAction);
        document.addEventListener("cut", preventDefaultAction);
        document.addEventListener("paste", preventDefaultAction);
        document.addEventListener("dragstart", preventDefaultAction);
        window.addEventListener("resize", onResize);

        return () => {
            document.removeEventListener("visibilitychange", onTab);
            document.removeEventListener("fullscreenchange", onFull);
            document.removeEventListener("keydown", blockDevtools);
            document.removeEventListener("contextmenu", handleContextMenu);
            window.removeEventListener("resize", onResize);
            document.removeEventListener("selectstart", preventDefaultAction);
            document.removeEventListener("copy", preventDefaultAction);
            document.removeEventListener("cut", preventDefaultAction);
            document.removeEventListener("paste", preventDefaultAction);
            document.removeEventListener("dragstart", preventDefaultAction);
        };

    }, [show]);

    // -------------------------------------------------------------
    // UI
    // -------------------------------------------------------------
    return (
        <Box sx={{
            background: '#f6f6f6', minHeight: '100vh', pb: 10, userSelect: "none",
            WebkitUserSelect: "none",
            WebkitTouchCallout: "none"
        }}>
            {/* Header */}
            <Paper sx={{
                p: 4, m: 2, borderRadius: '12px', position: 'relative',
                boxShadow: '0 2px 6px rgba(0,0,0,0.15)',
            }}>
                <Box sx={{
                    height: 10, width: '100%', position: 'absolute',
                    top: 0, left: 0, background: 'linear-gradient(90deg, #673ab7, #3f51b5)',
                    borderRadius: '12px 12px 0 0',
                }} />

                <Typography sx={{ fontSize: '1.8rem', fontWeight: 600 }}>
                    {exam.form.title} (<b>{questions_count} ข้อ</b>)
                </Typography>

                <Typography sx={{ mt: 1, color: '#5f6368' }}>
                    {exam.form.description}
                </Typography>

                {/* Save Status */}
                <Box sx={{ display: "flex", alignItems: "center", mt: 1 }}>
                    {saveStatus === "saving" && (
                        <>
                            <CircularProgress size={16} sx={{ mr: 1 }} />
                            <Typography variant="body2">กำลังบันทึก...</Typography>
                        </>
                    )}
                    {saveStatus === "saved" && (
                        <Typography variant="body2" color="green">✔ บันทึกแล้ว</Typography>
                    )}
                    {saveStatus === "error" && (
                        <Typography variant="body2" color="error">
                            ⚠ บันทึกล้มเหลว — กำลังพยายามใหม่...
                        </Typography>
                    )}
                </Box>
            </Paper>

            {/* Before Start */}
            {!show && (
                <Box sx={{ px: { xs: 1.5, sm: 2 } }}>

                    <Paper sx={{
                        p: 4, m: 2, borderRadius: 4,
                        boxShadow: "0 4px 10px rgba(0,0,0,0.1)",
                        maxWidth: 700, mx: "auto",
                    }}>
                        <Typography variant="h5" fontWeight={700}>
                            ผู้คุมสอบ: {exam.form.owner.name}
                        </Typography>

                        <Typography variant="h5" fontWeight={700}>
                            ผู้เข้าสอบ: {auth?.student.name}
                        </Typography>


                        <Typography sx={{ mt: 1, color: "text.secondary" }}>
                            เวลาเข้าสอบ: {exam.start_date}
                            <br />
                            เวลาสิ้นสุด: {exam.end_date}
                        </Typography>

                        <Box sx={{ my: 3, borderBottom: "1px solid #ddd" }} />

                        <Typography variant="h6" fontWeight={600}>กติกาการสอบ</Typography>
                        <ul style={{ marginTop: 8, color: "#5f6368", lineHeight: 1.7 }}>
                            <li>ห้ามสลับแท็บ / เปิดหน้าต่างใหม่</li>
                            <li>ห้ามปิดโหมดเต็มจอ</li>
                            <li>ห้ามแบ่งหน้าจอ</li>
                            <li>ห้ามเปิด Developer Tools</li>
                            <li>ห้ามคัดลอกข้อความ</li>
                            <li>ห้ามแคปหน้าจอ</li>
                        </ul>

                        <Alert severity="warning" sx={{ mt: 3 }} variant="outlined">
                            โปรดอ่านกติกาให้เข้าใจ ก่อนเริ่มทำข้อสอบ
                        </Alert>

                        <Box textAlign="center" sx={{ mt: 4 }}>
                            <Button variant="contained" size="large" sx={{ px: 4 }} disabled={auth?.student.status == 'banned'} onClick={handleStartExam}>

                                {
                                    auth?.student.status == 'banned' ? "คุณถูกระงับการสอบ" : "เริ่มทำข้อสอบ"
                                }
                            </Button>
                        </Box>
                    </Paper>
                </Box>
            )}

            {/* Exam Body */}
            {show && (
                <Box sx={{ maxWidth: 700, mx: 'auto', mt: 4, px: 2 }}>
                    <ExamTimer
                        hours={hours}
                        minutes={minutes}
                        seconds={seconds}
                        danger={danger}
                    />
                    {questions.map((q, index) => (
                        <Paper key={q.id} sx={{ p: 4, borderRadius: 4, mb: 3 }}>
                            <Typography variant="h5" fontWeight="bold">
                                {index + 1}. {q.question.question_text}
                            </Typography>

                            <Typography variant="caption" color="text.secondary">{q.description}</Typography>

                            <RadioGroup
                                value={answers[q.id] || ""}
                                onChange={(e) => autoSave(q.id, e.target.value)}
                                sx={{ mt: 2 }}
                            >
                                {q.question.choices.map(c => (
                                    <FormControlLabel
                                        key={c.id}
                                        value={c.id}
                                        control={<Radio disabled={saveStatus === "saving"} />}
                                        label={c.choice_text}
                                    />
                                ))}
                            </RadioGroup>
                        </Paper>
                    ))}
                    {errors.not_complete && (
                        <Alert severity="error" sx={{ mb: 2 }}>
                            {errors.not_complete}
                        </Alert>
                    )}

                    {errors.exam && (
                        <Alert severity="error" sx={{ mb: 2 }}>
                            {errors.exam}
                        </Alert>
                    )}


                    <Button
                        variant="contained"
                        color="success"
                        fullWidth
                        size="large"
                        onClick={handleSubmit}
                        disabled={saveStatus == 'saving'}
                    >
                        ส่งคำตอบ
                    </Button>
                </Box>
            )}

            {/* Cheat Pause Screen */}
            <Backdrop
                open={cheatPause}
                sx={{
                    color: '#fff',
                    zIndex: theme => theme.zIndex.drawer + 9999,
                    backdropFilter: 'blur(8px)',
                    bgcolor: 'rgba(0,0,0,0.65)',
                    flexDirection: 'column'
                }}
            >
                <Typography variant="h3" fontWeight="bold" sx={{ mb: 2 }}>
                    ตรวจพบการโกง
                </Typography>
                <Typography variant="h5" sx={{ mb: 3, color: '#ffe082' }}>
                    รอครูคุมสอบตัดสินใจ...
                </Typography>
                <Alert severity="error" variant="filled" sx={{ maxWidth: 400 }}>
                    คุณได้ละเมิดกติกาการสอบ ระบบได้แจ้งครูเรียบร้อยแล้ว
                </Alert>
            </Backdrop>
        </Box>
    );
}
