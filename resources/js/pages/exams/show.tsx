import {
    Alert,
    Snackbar,
    keyframes,
    Backdrop,
    Box,
    Button,
    CircularProgress,
    FormControlLabel,
    Paper,
    Radio,
    RadioGroup,
    TextField,
    Typography,
    Chip,
    alpha,
    useTheme,
    useMediaQuery,
    Stack,
    LinearProgress,
    Avatar,
    Divider,
    Fade,
    Zoom,
    IconButton,
    Tooltip,
    Badge,
} from '@mui/material';
import RadioButtonCheckedIcon from '@mui/icons-material/RadioButtonChecked';
import EditNoteIcon from '@mui/icons-material/EditNote';
import PlayArrowIcon from '@mui/icons-material/PlayArrow';
import SendIcon from '@mui/icons-material/Send';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import ErrorOutlineIcon from '@mui/icons-material/ErrorOutline';
import WarningAmberIcon from '@mui/icons-material/WarningAmber';
import AccessTimeIcon from '@mui/icons-material/AccessTime';
import PersonIcon from '@mui/icons-material/Person';
import SchoolIcon from '@mui/icons-material/School';
import SecurityIcon from '@mui/icons-material/Security';
import BlockIcon from '@mui/icons-material/Block';
import RefreshIcon from '@mui/icons-material/Refresh';
import CloudDoneIcon from '@mui/icons-material/CloudDone';
import CloudOffIcon from '@mui/icons-material/CloudOff';
import SyncIcon from '@mui/icons-material/Sync';
import KeyboardArrowUpIcon from '@mui/icons-material/KeyboardArrowUp';
import CloudQueueIcon from '@mui/icons-material/CloudQueue';
import BuildIcon from '@mui/icons-material/Build';

import { useEffect, useRef, useState, useCallback } from 'react';
import { router, useForm, usePage } from '@inertiajs/react';
import { UAParser } from 'ua-parser-js';
import { submitExam, startExam, cheat, forceSubmitExam, timeStatus, showResult, autosave } from '@/actions/App/Http/Controllers/ExamController';
import { csrfHeaders } from '@/lib/csrf';
import InAppBrowserGuard from '@/components/exams/InAppBrowserGuard';
import { useInAppBrowser } from '@/lib/inAppBrowser';
import ExamTimer from '@/components/exams/Timer';
import VisibilityOffIcon from '@mui/icons-material/VisibilityOff';
import NavigateBeforeIcon from '@mui/icons-material/NavigateBefore';
import NavigateNextIcon from '@mui/icons-material/NavigateNext';


// ชิป "บันทึกแล้ว" เปล่งแสงสั้นๆ ตอนบันทึกสำเร็จ
const savedPulse = keyframes`
    0% { box-shadow: 0 0 0 0 rgba(46, 125, 50, 0.55); transform: scale(1); }
    40% { box-shadow: 0 0 0 6px rgba(46, 125, 50, 0.18); transform: scale(1.04); }
    100% { box-shadow: 0 0 0 10px rgba(46, 125, 50, 0); transform: scale(1); }
`;

// ลายน้ำระบุตัวตน: ชื่อ / รหัส / ห้อง เรียงสลับฟันปลาเอียงทั่วหน้าจอ (ภาพแคปหลุดไปจะรู้ว่ามาจากใคร)
function examWatermark(name: string, number: string, room: string) {
    const esc = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');
    const line1 = esc(name);
    const line2 = esc(`${number} • ห้อง ${room}`);
    // tile 360x220: แถวบนชิดซ้าย แถวล่างเยื้องครึ่งช่อง → สลับฟันปลาเมื่อปูต่อกัน
    const block = (x: number, y: number) =>
        `<g transform='rotate(-24 ${x} ${y})'>` +
        `<text x='${x}' y='${y}' font-family='Sarabun,Tahoma,sans-serif' font-size='15' font-weight='700' fill='rgba(30,41,59,0.10)'>${line1}</text>` +
        `<text x='${x}' y='${y + 19}' font-family='Sarabun,Tahoma,sans-serif' font-size='13' fill='rgba(30,41,59,0.10)'>${line2}</text>` +
        `</g>`;
    const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='360' height='220'>${block(10, 80)}${block(190, 190)}</svg>`;
    return `url("data:image/svg+xml;utf8,${encodeURIComponent(svg)}")`;
}

// ป้ายตัวเลือกตามตำแหน่งที่แสดง (ลำดับตัวเลือกถูกสลับแยกตามผู้เข้าสอบ)
const THAI_CHOICE_LABELS = ['ก', 'ข', 'ค', 'ง', 'จ', 'ฉ', 'ช', 'ซ', 'ฌ', 'ญ'];
const choiceLabel = (index: number) => THAI_CHOICE_LABELS[index] ?? String(index + 1);

export default function Show({ exam, questions, questions_count, time_limit_minutes, deadline, server_now, exam_closed }: any) {
    const theme = useTheme();
    const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
    const { auth } = usePage().props;
    const { errors } = usePage().props;

    // เปิดผ่าน Messenger / LINE: ห้ามเริ่มทำข้อสอบจนกว่าจะเปิดในเบราว์เซอร์หลัก
    const inAppBrowser = useInAppBrowser();

    const [show, setShow] = useState(false);
    const [cheatPause, setCheatPause] = useState(false);
    const [isLocked, setIsLocked] = useState(false);
    const [showScrollTop, setShowScrollTop] = useState(false);
    const hasForceSubmitted = useRef(false);
    const isRefreshingRef = useRef(false);
    const [isStarting, setIsStarting] = useState(false);

    const [showResumeModal, setShowResumeModal] = useState(false);

    // ===== จับเวลาสอบ =====
    // เส้นตายคำนวณที่ server (started_at + เวลาสอบ + เวลาที่ครูเพิ่ม)
    // ใช้ server_now ชดเชยกรณีนาฬิกาเครื่องนักเรียนไม่ตรง (หรือถูกปรับเวลา)
    const [deadlineMs, setDeadlineMs] = useState<number | null>(deadline ? Date.parse(deadline) : null);
    const deadlineMsRef = useRef<number | null>(deadlineMs);
    const clockOffsetRef = useRef(server_now ? Date.parse(server_now) - Date.now() : 0);
    const [extensionNotice, setExtensionNotice] = useState<string | null>(null);

    const applyDeadline = useCallback((nextIso: string | null, serverNowIso?: string | null) => {
        if (serverNowIso) {
            clockOffsetRef.current = Date.parse(serverNowIso) - Date.now();
        }
        const next = nextIso ? Date.parse(nextIso) : null;
        const prev = deadlineMsRef.current;
        if (prev !== null && next !== null && next > prev) {
            const added = Math.round((next - prev) / 60000);
            if (added > 0) {
                setExtensionNotice(`อาจารย์เพิ่มเวลาสอบให้ ${added} นาที`);
            }
        } else if (prev !== null && next !== null && next < prev) {
            const removed = Math.round((prev - next) / 60000);
            if (removed > 0) {
                setExtensionNotice(`อาจารย์ปรับเวลาสอบ เวลาลดลง ${removed} นาที`);
            }
        }
        deadlineMsRef.current = next;
        setDeadlineMs(next);
    }, []);

    // props เปลี่ยน (เช่น หลังกดเริ่มสอบ) → อัปเดตเส้นตาย
    useEffect(() => {
        applyDeadline(deadline ?? null, server_now);
    }, [deadline, server_now, applyDeadline]);

    const [timeLeft, setTimeLeft] = useState<number | null>(null);

    useEffect(() => {
        if (!show || deadlineMs === null) return;

        const tick = () => setTimeLeft(Math.max(0, deadlineMs - (Date.now() + clockOffsetRef.current)));
        tick();
        const interval = setInterval(tick, 1000);

        return () => clearInterval(interval);
    }, [show, deadlineMs]);

    // ถามเวลาจาก server ทุก 15 วินาที เพื่อรับเวลาที่ครูเพิ่มให้ และรู้ว่าถูกปิดการสอบไปแล้วหรือยัง
    useEffect(() => {
        if (!show) return;

        const poll = async () => {
            try {
                const res = await fetch(timeStatus(exam.id).url, {
                    headers: { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
                    credentials: 'same-origin',
                });
                if (!res.ok) return;
                const data = await res.json();
                if (data.status === 'finished') {
                    isRefreshingRef.current = true;
                    router.visit(showResult(exam.id).url);
                    return;
                }
                applyDeadline(data.deadline ?? null, data.server_now);
            } catch {
                // เครือข่ายหลุดชั่วคราว: ใช้เส้นตายเดิมไปก่อน
            }
        };

        const interval = setInterval(poll, 15000);
        return () => clearInterval(interval);
    }, [show, exam.id, applyDeadline]);

    const danger = timeLeft !== null && timeLeft <= 5 * 60 * 1000;

    const hours = timeLeft ? Math.floor(timeLeft / (1000 * 60 * 60)) : 0;
    const minutes = timeLeft ? Math.floor((timeLeft % (1000 * 60 * 60)) / (1000 * 60)) : 0;
    const seconds = timeLeft ? Math.floor((timeLeft % (1000 * 60)) / 1000) : 0;


    const { data, setData, post } = useForm({
        answers: {},
    });

    const parser = new UAParser();
    const result = parser.getResult();

    const [answers, setAnswers] = useState({});
    const answersRef = useRef({});

    // ===== ระบบกันคำตอบหาย (บันทึกอัตโนมัติแบบทนเน็ตหลุด) =====
    // คำตอบที่ยังไม่ถึง server เก็บไว้ทั้งในหน่วยความจำและ localStorage
    // เน็ตหลุด / แท็บถูกปิด / รีเฟรช / แบตหมด → เปิดหน้าใหม่แล้วระบบส่งต่อให้อัตโนมัติ
    const studentId = (auth as any)?.student?.id ?? 'guest';
    const storageKey = `eyeguard:exam:${exam.id}:${studentId}:pending`;

    const pendingQueueRef = useRef<Record<string, string>>({}); // รอส่ง
    const inflightRef = useRef<Record<string, string>>({}); // กำลังส่ง (ยังไม่ยืนยัน)
    const [pendingCount, setPendingCount] = useState(0);

    const [syncStatus, setSyncStatus] = useState<"synced" | "syncing" | "pending" | "offline" | "error">("synced");
    const [syncErrorMessage, setSyncErrorMessage] = useState<string | null>(null);
    // บันทึกสำเร็จล่าสุด: ให้ชิป "บันทึกแล้ว" เปล่งแสงสั้นๆ 1.4 วินาทีแล้วกลับมานิ่ง
    const [justSaved, setJustSaved] = useState(false);
    const justSavedTimerRef = useRef<any>(null);
    useEffect(() => () => clearTimeout(justSavedTimerRef.current), []);

    // ===== ม่านดำบดบังข้อสอบ (Blackout Curtain) =====
    // หน้าสอบเสีย focus (แตะแชทเฮด Messenger / หน้าต่างลอย / สลับแอป) → ปิดทับโจทย์ทั้งหมดทันที
    // กลับมาแตะหน้าสอบ → เปิดม่านเอง (การรายงานทุจริตยังทำงานตามระบบ anti-cheat เดิม)
    const [curtain, setCurtain] = useState(false);
    useEffect(() => {
        if (!show) {
            setCurtain(false);
            return;
        }

        const update = () => {
            const hidden = document.hidden || document.visibilityState === "hidden";
            setCurtain(hidden || !document.hasFocus());
        };
        const onBlur = () => setCurtain(true); // ทันที ไม่รอรอบตรวจ
        const onFocus = () => update();

        update();
        window.addEventListener("blur", onBlur);
        window.addEventListener("focus", onFocus);
        document.addEventListener("visibilitychange", update);
        // บาง Android ไม่ยิง blur เมื่อแตะหน้าต่างลอย จึงเช็กซ้ำทุก 200ms
        const poll = setInterval(update, 200);

        return () => {
            clearInterval(poll);
            window.removeEventListener("blur", onBlur);
            window.removeEventListener("focus", onFocus);
            document.removeEventListener("visibilitychange", update);
        };
    }, [show]);

    // ===== แสดงข้อสอบทีละข้อ =====
    // ภาพแคปหน้าจอหนึ่งภาพได้แค่ข้อเดียว และลำดับข้อของแต่ละคนถูกสลับ จึงส่งต่อให้เพื่อนได้ยาก
    const questionIndexKey = `eyeguard:exam:${exam.id}:${(auth as any)?.student?.id ?? 'guest'}:q`;
    const [currentIndex, setCurrentIndex] = useState<number>(() => {
        try {
            const saved = parseInt(sessionStorage.getItem(questionIndexKey) ?? '0', 10);
            return Number.isFinite(saved) && saved >= 0 ? saved : 0;
        } catch {
            return 0;
        }
    });
    const totalQuestions = questions?.length ?? 0;
    const safeIndex = totalQuestions > 0 ? Math.min(currentIndex, totalQuestions - 1) : 0;
    const questionTopRef = useRef<HTMLDivElement | null>(null);

    const goToQuestion = useCallback((index: number) => {
        if (totalQuestions === 0) return;
        const next = Math.max(0, Math.min(index, totalQuestions - 1));
        setCurrentIndex(next);
        try {
            sessionStorage.setItem(questionIndexKey, String(next));
        } catch {
            // ignore
        }
        // เลื่อนกลับไปหัวข้อ (ช่องพิมพ์อาจยังมี focus → ปล่อยก่อนเพื่อไม่ให้คีย์บอร์ดค้าง)
        (document.activeElement as HTMLElement | null)?.blur?.();
        questionTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, [totalQuestions, questionIndexKey]);

    const studentInfo = (auth as any)?.student;
    const watermarkBg = studentInfo
        ? examWatermark(String(studentInfo.name ?? ''), String(studentInfo.number ?? ''), String(studentInfo.room ?? ''))
        : null;
    const [isOnline, setIsOnline] = useState(typeof navigator === 'undefined' ? true : navigator.onLine !== false);
    const isSyncingRef = useRef(false);
    const retryCountRef = useRef(0);
    const retryTimerRef = useRef<any>(null);
    const syncTimerRef = useRef<any>(null);
    const stoppedRef = useRef(false); // ส่งข้อสอบแล้ว / ถูกปิดการสอบ → หยุด autosave
    const triggerSyncRef = useRef<() => void>(() => {});

    const answeredCount = Object.keys(answers).filter(k => answers[k] && answers[k].toString().trim() !== '').length;

    const unsyncedAnswers = () => ({ ...inflightRef.current, ...pendingQueueRef.current });

    const persistPending = useCallback(() => {
        const all = { ...inflightRef.current, ...pendingQueueRef.current };
        try {
            if (Object.keys(all).length === 0) {
                localStorage.removeItem(storageKey);
            } else {
                localStorage.setItem(storageKey, JSON.stringify({ answers: all, savedAt: Date.now() }));
            }
        } catch {
            // storage เต็ม / ถูกปิด (private mode): ยังมีคิวในหน่วยความจำ
        }
        setPendingCount(Object.keys(all).length);
    }, [storageKey]);

    const readPersisted = useCallback((): Record<string, string> => {
        try {
            const raw = localStorage.getItem(storageKey);
            const parsed = raw ? JSON.parse(raw) : null;
            return parsed && parsed.answers && typeof parsed.answers === 'object' ? parsed.answers : {};
        } catch {
            return {};
        }
    }, [storageKey]);

    const clearPersisted = useCallback(() => {
        pendingQueueRef.current = {};
        inflightRef.current = {};
        try {
            localStorage.removeItem(storageKey);
        } catch {
            // ignore
        }
        setPendingCount(0);
    }, [storageKey]);

    const goToResult = useCallback(() => {
        stoppedRef.current = true;
        isRefreshingRef.current = true;
        clearPersisted();
        router.visit(showResult(exam.id).url);
    }, [exam.id, clearPersisted]);

    const scheduleRetry = useCallback(() => {
        clearTimeout(retryTimerRef.current);
        // 2, 4, 8, 16, 30, 30, ... วินาที (ลองไปเรื่อยๆ จนกว่าจะสำเร็จ)
        const delay = Math.min(30000, 1000 * Math.pow(2, Math.min(retryCountRef.current, 5)));
        retryTimerRef.current = setTimeout(() => triggerSyncRef.current(), delay);
    }, []);

    const triggerSync = useCallback(async () => {
        if (stoppedRef.current || isSyncingRef.current) return;
        if (Object.keys(pendingQueueRef.current).length === 0) return;

        if (typeof navigator !== 'undefined' && navigator.onLine === false) {
            setSyncStatus("offline");
            return; // รอ event 'online'
        }

        isSyncingRef.current = true;
        setSyncStatus("syncing");

        const toSync = { ...pendingQueueRef.current };
        inflightRef.current = toSync;
        pendingQueueRef.current = {};
        persistPending();

        // ok = server บันทึกแล้ว, auth = เซสชันหลุด/ถูกระงับ (ไม่ลองซ้ำอัตโนมัติ), retry = เน็ต/server มีปัญหา
        let outcome: 'ok' | 'auth' | 'retry' = 'retry';
        let data: any = null;

        try {
            const controller = new AbortController();
            const timeout = setTimeout(() => controller.abort(), 15000);
            let res: Response;
            try {
                res = await fetch(autosave(exam.id).url, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        Accept: 'application/json',
                        'X-Requested-With': 'XMLHttpRequest',
                        ...csrfHeaders(),
                    },
                    credentials: 'same-origin',
                    body: JSON.stringify({ answers: toSync }),
                    signal: controller.signal,
                });
            } finally {
                clearTimeout(timeout);
            }
            data = await res.json().catch(() => null);

            if (res.ok && data) {
                outcome = 'ok';
            } else if (res.status === 422) {
                outcome = 'ok'; // ข้อมูลไม่ถูกต้อง ส่งซ้ำก็ไม่ผ่าน: ทิ้งชุดนี้
            } else if (res.status === 401 || res.status === 403) {
                outcome = 'auth';
            }
        } catch {
            outcome = 'retry'; // เน็ตหลุด / timeout
        } finally {
            isSyncingRef.current = false;
        }

        if (outcome === 'ok') {
            inflightRef.current = {};
            retryCountRef.current = 0;
            setSyncErrorMessage(null);
            persistPending();

            if (data?.status === 'finished') {
                goToResult();
                return;
            }
            if (data && 'deadline' in data) {
                applyDeadline(data.deadline ?? null, data.server_now);
            }

            if (Object.keys(pendingQueueRef.current).length > 0) {
                setSyncStatus("pending");
                setTimeout(() => triggerSyncRef.current(), 300);
            } else {
                setSyncStatus("synced");
                setJustSaved(true);
                clearTimeout(justSavedTimerRef.current);
                justSavedTimerRef.current = setTimeout(() => setJustSaved(false), 1400);
            }
            return;
        }

        // ไม่สำเร็จ: คืนคำตอบเข้าคิว (คำตอบที่แก้ใหม่ระหว่างส่งมีลำดับความสำคัญกว่า) และเก็บในเครื่องไว้
        pendingQueueRef.current = { ...toSync, ...pendingQueueRef.current };
        inflightRef.current = {};
        persistPending();

        if (outcome === 'auth') {
            setSyncStatus("error");
            setSyncErrorMessage(
                data?.status === 'banned'
                    ? 'ถูกระงับการสอบ คำตอบที่ยังไม่ได้บันทึกถูกเก็บไว้ในเครื่องนี้'
                    : (data?.error || 'เซสชันการสอบหมดอายุ คำตอบถูกเก็บไว้ในเครื่องนี้ กรุณาเข้าสอบใหม่ด้วยข้อมูลเดิมในเครื่องเดิม')
            );
            if (data?.status === 'banned') {
                router.reload();
            }
            return;
        }

        retryCountRef.current++;
        if (typeof navigator !== 'undefined' && navigator.onLine === false) {
            setSyncStatus("offline");
        } else {
            setSyncStatus(retryCountRef.current >= 3 ? "error" : "pending");
            setSyncErrorMessage(retryCountRef.current >= 3 ? 'เชื่อมต่อ server ไม่ได้ ระบบจะลองบันทึกให้อัตโนมัติ' : null);
        }
        scheduleRetry();
    }, [exam.id, persistPending, goToResult, applyDeadline, scheduleRetry]);

    triggerSyncRef.current = triggerSync;

    // ปรนัยกดครั้งเดียวจบ ส่งเกือบทันที (เผื่อเวลาให้รวมการกดเปลี่ยนใจติดกัน) ส่วนข้อเขียนรอให้หยุดพิมพ์ก่อน
    const handleAnswerChange = useCallback((qid: string, value: string, syncDelayMs = 800) => {
        if (isLocked || stoppedRef.current) return;

        setAnswers(prev => {
            const updated = { ...prev, [qid]: value };
            answersRef.current = updated;
            return updated;
        });

        pendingQueueRef.current[qid] = value;
        persistPending(); // เก็บลงเครื่องทันที ก่อนส่ง
        setSyncStatus(typeof navigator !== 'undefined' && navigator.onLine === false ? "offline" : "pending");

        clearTimeout(syncTimerRef.current);
        syncTimerRef.current = setTimeout(() => triggerSyncRef.current(), syncDelayMs);
    }, [isLocked, persistPending]);

    const handleRetrySync = useCallback(() => {
        retryCountRef.current = 0;
        setSyncErrorMessage(null);
        setSyncStatus("pending");
        triggerSyncRef.current();
    }, []);

    // โหลดคำตอบจาก server แล้วทับด้วยคำตอบที่ค้างอยู่ในเครื่อง (ใหม่กว่า เพราะยังส่งไม่ถึง server)
    useEffect(() => {
        const restored: Record<string, string> = {};
        if (!questions || questions?.length === 0) return;

        questions.forEach(q => {
            if (q.question.question_type === 'choice' && q.answer_choice) {
                restored[q.id] = q.answer_choice;
            } else if (q.question.question_type === 'answer' && q.question_answer) {
                restored[q.id] = q.question_answer;
            }
        });

        const validIds = new Set(questions.map((q: any) => String(q.id)));
        const local = readPersisted();
        const recovered: Record<string, string> = {};
        Object.entries(local).forEach(([qid, value]) => {
            if (validIds.has(String(qid))) {
                restored[qid] = value;
                recovered[qid] = value;
            }
        });

        setAnswers(restored);
        answersRef.current = restored;

        pendingQueueRef.current = { ...recovered, ...pendingQueueRef.current };
        persistPending();
        if (Object.keys(pendingQueueRef.current).length > 0) {
            setSyncStatus("pending");
            setTimeout(() => triggerSyncRef.current(), 500);
        }
    }, [questions, readPersisted, persistPending]);

    // เน็ตกลับมา / กลับมาที่แท็บ → ส่งทันที, และเช็กคิวทุก 10 วินาทีเผื่อ navigator.onLine ไม่ตรงความจริง
    useEffect(() => {
        const goOnline = () => {
            setIsOnline(true);
            retryCountRef.current = 0;
            triggerSyncRef.current();
            if (retrySubmitRef.current) {
                clearTimeout(submitTimerRef.current);
                retrySubmitRef.current();
            }
        };
        const goOffline = () => {
            setIsOnline(false);
            if (Object.keys(unsyncedAnswers()).length > 0) setSyncStatus("offline");
        };
        const onVisible = () => {
            if (document.visibilityState === 'visible') triggerSyncRef.current();
        };
        // แท็บกำลังถูกปิด/ย่อ: ส่งคำตอบที่ค้างแบบ keepalive (ไม่สำเร็จก็ยังมีใน localStorage)
        const onPageHide = () => {
            const all = unsyncedAnswers();
            if (stoppedRef.current || Object.keys(all).length === 0) return;
            try {
                fetch(autosave(exam.id).url, {
                    method: 'POST',
                    keepalive: true,
                    headers: {
                        'Content-Type': 'application/json',
                        Accept: 'application/json',
                        'X-Requested-With': 'XMLHttpRequest',
                        ...csrfHeaders(),
                    },
                    credentials: 'same-origin',
                    body: JSON.stringify({ answers: all }),
                }).catch(() => {});
            } catch {
                // ignore
            }
        };
        const heartbeat = setInterval(() => {
            if (!isSyncingRef.current && Object.keys(pendingQueueRef.current).length > 0) {
                triggerSyncRef.current();
            }
        }, 10000);

        window.addEventListener('online', goOnline);
        window.addEventListener('offline', goOffline);
        document.addEventListener('visibilitychange', onVisible);
        window.addEventListener('pagehide', onPageHide);

        return () => {
            clearInterval(heartbeat);
            clearTimeout(retryTimerRef.current);
            window.removeEventListener('online', goOnline);
            window.removeEventListener('offline', goOffline);
            document.removeEventListener('visibilitychange', onVisible);
            window.removeEventListener('pagehide', onPageHide);
        };
    }, [exam.id]);

    useEffect(() => {
        const handleBeforeUnload = (e: BeforeUnloadEvent) => {
            if (isRefreshingRef.current) return;

            if (Object.keys(unsyncedAnswers()).length > 0) {
                e.preventDefault();
                e.returnValue = 'มีคำตอบที่ยังไม่ได้บันทึก คุณแน่ใจหรือไม่ว่าต้องการออก?';
            }
        };

        window.addEventListener('beforeunload', handleBeforeUnload);
        return () => window.removeEventListener('beforeunload', handleBeforeUnload);
    }, []);

    // ===== ส่งข้อสอบแบบลองซ้ำจนสำเร็จ =====
    // Inertia ไม่เรียก onError ตอนเน็ตหลุด และยกเลิก visit เดิมเมื่อมี visit ใหม่ (เช่น รายงานการโกง)
    // จึงต้องลองใหม่เองใน onFinish/onCancel
    const submitTimerRef = useRef<any>(null);
    const retrySubmitRef = useRef<null | (() => void)>(null);
    const [submitIssue, setSubmitIssue] = useState<string | null>(null);

    const submitReliably = useCallback((url: string, onValidationError?: () => void) => {
        clearTimeout(submitTimerRef.current);

        const attempt = () => {
            retrySubmitRef.current = null;
            let settled = false;

            const retryLater = () => {
                if (settled) return;
                settled = true;
                setSubmitIssue(
                    typeof navigator !== 'undefined' && navigator.onLine === false
                        ? 'ออฟไลน์อยู่ คำตอบถูกเก็บไว้ในเครื่องแล้ว ระบบจะส่งข้อสอบให้อัตโนมัติเมื่อเชื่อมต่อได้ (ห้ามปิดหน้านี้)'
                        : 'ส่งข้อสอบไม่สำเร็จ กำลังลองใหม่อัตโนมัติ...'
                );
                retrySubmitRef.current = attempt;
                submitTimerRef.current = setTimeout(attempt, 5000);
            };

            router.post(url, { answers: answersRef.current }, {
                preserveScroll: true,
                onSuccess: (page: any) => {
                    settled = true;
                    setSubmitIssue(null);
                    if (page?.component === 'exams/result') {
                        stoppedRef.current = true;
                        clearPersisted();
                    }
                },
                onError: () => {
                    settled = true;
                    setSubmitIssue(null);
                    onValidationError?.();
                },
                onCancel: retryLater,
                onFinish: retryLater,
            });
        };

        attempt();
    }, [clearPersisted]);

    // หมดเวลา → ล็อกหน้าสอบและบังคับส่งพร้อมคำตอบล่าสุด (server ตรวจเวลาซ้ำอีกชั้น และผ่อนผันให้ 3 นาที)
    useEffect(() => {
        if (!show || timeLeft === null || timeLeft > 0 || hasForceSubmitted.current) return;

        hasForceSubmitted.current = true;
        isRefreshingRef.current = true;
        setIsLocked(true);

        submitReliably(forceSubmitExam(exam.id).url);
    }, [show, timeLeft, exam.id, submitReliably]);

    useEffect(() => {
        const handleScroll = () => {
            setShowScrollTop(window.scrollY > 400);
        };
        window.addEventListener('scroll', handleScroll);
        return () => window.removeEventListener('scroll', handleScroll);
    }, []);

    const scrollToTop = () => {
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };


    const handleStartExam = () => {
        if (isStarting || inAppBrowser) return;
        setIsStarting(true);

        document.documentElement.requestFullscreen?.();

        router.post(startExam(exam.id).url, {}, {
            preserveState: true,
            onSuccess: () => {
                setShow(true);
                setIsStarting(false);
            },
            // เน็ตหลุด/ถูกยกเลิก: ปลดปุ่มให้กดใหม่ได้
            onFinish: () => setIsStarting(false),
            onCancel: () => setIsStarting(false),
        });
    };

    useEffect(() => {
        try {
            if (sessionStorage.getItem('exam_safe_refresh') === exam.id.toString()) {
                sessionStorage.removeItem('exam_safe_refresh');
                setShowResumeModal(true);
            }
        } catch (e) {
        }
    }, []);

    const handleResumeExam = () => {
        setShowResumeModal(false);
        handleStartExam();
    };

    const handleSafeRefresh = async () => {
        isRefreshingRef.current = true;

        try {
            sessionStorage.setItem('exam_safe_refresh', exam.id.toString());
        } catch (e) {

        }

        if (document.fullscreenElement) {
            await document.exitFullscreen();
        }

        setTimeout(() => {
            window.location.reload();
        }, 100);
    };


    const [isSubmitting, setIsSubmitting] = useState(false);

    const handleSubmit = () => {
        if (isLocked || isSubmitting) return;

        setIsSubmitting(true);
        isRefreshingRef.current = true; // ระหว่างส่ง ไม่นับการออกจากหน้าเป็นการโกง

        submitReliably(submitExam(exam.id).url, () => {
            // ตอบไม่ครบ ฯลฯ: ให้แก้แล้วกดส่งใหม่
            setIsSubmitting(false);
            isRefreshingRef.current = false;
        });
    };


    const isReportingCheatRef = useRef(false);
    const [lastCheatReason, setLastCheatReason] = useState<string | null>(null);

    const cheatReasonText = (type: string | null) => {
        if (type === "tab_switch") return "สลับแท็บ / พับหน้าจอ / ออกจากหน้าสอบ";
        if (type === "exit_fullscreen") return "ออกจากโหมดเต็มหน้าจอ (Fullscreen)";
        if (type === "screen_resize_split") return "แบ่งหน้าจอ (Split Screen) / ย่อขนาดหน้าต่าง หรือมีคีย์บอร์ดของแอปอื่นเด้งขึ้นมาทับหน้าสอบ";
        if (type === "window_blur") return "ตรวจพบการเปิดหน้าต่างลอย หรือแตะแชทเฮด Messenger";
        return "ละเมิดกติกาการควบคุมหน้าจอสอบ";
    };

    const reportCheat = useCallback((type: "tab_switch" | "window_blur" | "exit_fullscreen" | "screen_resize_split") => {
        if (isRefreshingRef.current || isReportingCheatRef.current || isLocked) return;

        isReportingCheatRef.current = true;
        setLastCheatReason(type);
        setCheatPause(true);

        router.post(
            cheat(exam.id).url,
            { type },
            {
                preserveState: true,
                preserveScroll: true,
            }
        );

        if (document.fullscreenElement) {
            document.exitFullscreen().catch(() => {});
        }
    }, [exam.id, isLocked]);

    useEffect(() => {
        if (auth?.student?.status === 'paused') {
            isReportingCheatRef.current = true;
            setCheatPause(true);
        } else if (auth?.student?.status === 'started') {
            isReportingCheatRef.current = false;
            setCheatPause(false);
        }
    }, [auth?.student?.status]);

    useEffect(() => {
        document.body.style.overflow = cheatPause ? "hidden" : "auto";
        return () => { document.body.style.overflow = "auto"; };
    }, [cheatPause]);

    useEffect(() => {
        if (!show || cheatPause || isLocked) return;

        let blurTimer: any = null;
        let resizeTimer: any = null;

        // 1. ตรวจจับการออกจากโหมดเต็มจอ (Exit Fullscreen)
        const onFull = () => {
            if (isRefreshingRef.current || isReportingCheatRef.current) return;
            if (!document.fullscreenElement) {
                reportCheat("exit_fullscreen");
            }
        };

        // 2. ตรวจจับการสลับแท็บ หรือพับหน้าจอลง (Visibility Hidden)
        const onTab = () => {
            if (isRefreshingRef.current || isReportingCheatRef.current) return;
            if (document.visibilityState === "hidden" || document.hidden) {
                reportCheat("tab_switch");
            }
        };

        // 3. ตรวจจับการเปิดหน้าต่างลอย (Floating App / Pop-up) หรือคลิกสลับไปโปรแกรมอื่น (Window Blur)
        const onWindowBlur = () => {
            if (isRefreshingRef.current || isReportingCheatRef.current) return;
            clearTimeout(blurTimer);
            blurTimer = setTimeout(() => {
                if (!document.hasFocus() && !isRefreshingRef.current && !isReportingCheatRef.current) {
                    reportCheat("window_blur");
                }
            }, 250);
        };

        // 4. ตรวจจับการแบ่งหน้าจอ (Split Screen) หรือย่อขนาดหน้าต่าง (Resize)
        const checkSplitOrResize = () => {
            if (isRefreshingRef.current || isReportingCheatRef.current) return;

            const screenW = window.screen.width || window.innerWidth;
            const screenH = window.screen.height || window.innerHeight;
            const viewW = window.innerWidth;
            const viewH = window.innerHeight;

            if (!screenW || !screenH) return;

            const wRatio = viewW / screenW;
            const hRatio = viewH / screenH;

            const activeTag = document.activeElement?.tagName;
            const isTyping = activeTag === "TEXTAREA" || activeTag === "INPUT";

            // หากความกว้างหน้าต่างย่อลงต่ำกว่า 82% ของหน้าจอ (เช่น แบ่งครึ่งจอซ้าย-ขวา)
            if (wRatio <= 0.82) {
                reportCheat("screen_resize_split");
                return;
            }

            // หากความสูงหน้าต่างย่อลงผิดปกติ (เช่น แบ่งขอบบน-ล่าง โดยไม่ได้เกิดจากคีย์บอร์ดมือถือตอนพิมพ์ข้อเขียน)
            const minHeightRatio = result.device.type === "mobile" || result.device.type === "tablet" ? 0.52 : 0.72;
            if (!isTyping && hRatio <= minHeightRatio) {
                reportCheat("screen_resize_split");
            }
        };

        const onResize = () => {
            clearTimeout(resizeTimer);
            resizeTimer = setTimeout(checkSplitOrResize, 200);
        };

        const blockDevtools = (e: KeyboardEvent) => {
            if (
                e.key === "F12" ||
                (e.ctrlKey && e.shiftKey && ["I", "J", "C", "i", "j", "c"].includes(e.key)) ||
                (e.ctrlKey && ["U", "u", "S", "s", "P", "p"].includes(e.key))
            ) {
                e.preventDefault();
            }
        };

        const preventDefaultAction = (e: Event) => e.preventDefault();
        const handleContextMenu = (e: Event) => e.preventDefault();

        // 5. Active Focus Heartbeat: ดักหน้าต่างลอย / Smart Sidebar / แชทเฮด Messenger บน Android
        // บางเครื่องไม่ยิง blur หรือ visibilitychange เมื่อนักเรียนแตะหน้าต่างที่ลอยซ้อนอยู่
        // จึงเช็กสถานะ focus เองทุก 300ms ถ้าเสีย focus ติดต่อกันเกิน 1 วินาทีถือว่าทุจริต
        const HEARTBEAT_MS = 300;
        const LOST_FOCUS_LIMIT_MS = 1000;
        const heartbeatArmedAt = Date.now() + 1500; // ผ่อนผันช่วงเริ่มสอบ/เข้าโหมดเต็มจอ
        let lostFocusSince: number | null = null;

        const focusHeartbeat = setInterval(() => {
            if (isRefreshingRef.current || isReportingCheatRef.current || Date.now() < heartbeatArmedAt) {
                lostFocusSince = null;
                return;
            }

            const hidden = document.hidden || document.visibilityState === "hidden";
            const unfocused = !document.hasFocus();

            if (!hidden && !unfocused) {
                lostFocusSince = null;
                return;
            }

            if (lostFocusSince === null) {
                lostFocusSince = Date.now();
                return;
            }

            if (Date.now() - lostFocusSince >= LOST_FOCUS_LIMIT_MS) {
                lostFocusSince = null;
                // หน้าถูกซ่อน = สลับแท็บ/แอป, หน้ายังแสดงแต่เสีย focus = มีหน้าต่างลอย/แชทเฮดทับอยู่
                reportCheat(hidden ? "tab_switch" : "window_blur");
            }
        }, HEARTBEAT_MS);

        // 6. คีย์บอร์ดของแอปภายนอก (Visual Viewport Keyboard Hijack)
        // ถ้าพื้นที่แสดงผลหดลงเหลือไม่ถึง 72% แต่นักเรียนไม่ได้กำลังพิมพ์ในช่องคำตอบของข้อสอบ
        // แปลว่ามีคีย์บอร์ดของแชทภายนอกหรือหน้าต่างค้นหาเด้งขึ้นมาแย่งพื้นที่
        const vv = window.visualViewport;
        const KEYBOARD_HIJACK_RATIO = 0.72;
        // ความสูงเต็มของหน้าจอแยกตามความกว้าง (หมุนจอแล้วความกว้างเปลี่ยน จึงไม่ใช้ฐานของแนวตั้งกับแนวนอน)
        const viewportBaselines: Record<number, number> = {};
        let keyboardTimer: any = null;

        const isExamTextEntry = (el: Element | null) => {
            if (!el) return false;
            if (el.tagName === "TEXTAREA") return true;
            if (el.tagName === "INPUT") {
                const type = (el as HTMLInputElement).type;
                // radio/checkbox ของข้อปรนัยไม่ทำให้คีย์บอร์ดเด้ง จึงไม่นับเป็นการพิมพ์
                return !["radio", "checkbox", "button", "submit", "reset", "range", "color", "file", "hidden", "image"].includes(type);
            }
            return (el as HTMLElement).isContentEditable === true;
        };

        const baselineFor = () => {
            if (!vv) return 0;
            const key = Math.round(vv.width);
            const candidate = Math.max(window.innerHeight, vv.scale <= 1.05 ? vv.height : 0);
            viewportBaselines[key] = Math.max(viewportBaselines[key] ?? 0, candidate);
            return viewportBaselines[key];
        };

        const isKeyboardHijacked = () => {
            if (!vv) return false;
            if (vv.scale > 1.05) return false; // นักเรียนซูมด้วยสองนิ้ว ไม่ใช่คีย์บอร์ด
            const baseline = baselineFor();
            if (!baseline) return false;
            return vv.height < baseline * KEYBOARD_HIJACK_RATIO && !isExamTextEntry(document.activeElement);
        };

        const onVisualViewportResize = () => {
            if (isRefreshingRef.current || isReportingCheatRef.current) return;
            clearTimeout(keyboardTimer);
            if (!isKeyboardHijacked()) return;
            // ยืนยันซ้ำหลัง 600ms: กันช่วงที่คีย์บอร์ดของช่องคำตอบเรากำลังปิด (เสีย focus ก่อนจอขยายกลับ)
            keyboardTimer = setTimeout(() => {
                if (!isRefreshingRef.current && !isReportingCheatRef.current && isKeyboardHijacked()) {
                    reportCheat("screen_resize_split");
                }
            }, 600);
        };

        baselineFor();
        vv?.addEventListener("resize", onVisualViewportResize);

        // ตรวจสอบขนาดหน้าจอทันทีที่เริ่มสอบ
        checkSplitOrResize();

        document.addEventListener("visibilitychange", onTab);
        document.addEventListener("fullscreenchange", onFull);
        window.addEventListener("blur", onWindowBlur);
        window.addEventListener("pagehide", onTab);
        window.addEventListener("resize", onResize);
        document.addEventListener("keydown", blockDevtools);
        document.addEventListener("contextmenu", handleContextMenu);
        document.addEventListener("selectstart", preventDefaultAction);
        document.addEventListener("copy", preventDefaultAction);
        document.addEventListener("cut", preventDefaultAction);
        document.addEventListener("paste", preventDefaultAction);
        document.addEventListener("dragstart", preventDefaultAction);

        return () => {
            clearInterval(focusHeartbeat);
            clearTimeout(keyboardTimer);
            vv?.removeEventListener("resize", onVisualViewportResize);
            clearTimeout(blurTimer);
            clearTimeout(resizeTimer);
            document.removeEventListener("visibilitychange", onTab);
            document.removeEventListener("fullscreenchange", onFull);
            window.removeEventListener("blur", onWindowBlur);
            window.removeEventListener("pagehide", onTab);
            window.removeEventListener("resize", onResize);
            document.removeEventListener("keydown", blockDevtools);
            document.removeEventListener("contextmenu", handleContextMenu);
            document.removeEventListener("selectstart", preventDefaultAction);
            document.removeEventListener("copy", preventDefaultAction);
            document.removeEventListener("cut", preventDefaultAction);
            document.removeEventListener("paste", preventDefaultAction);
            document.removeEventListener("dragstart", preventDefaultAction);
        };
    }, [show, cheatPause, isLocked, reportCheat, result.device.type]);

    // หมายเหตุ: เรียกเป็นฟังก์ชัน renderSyncStatusChip() ห้ามใช้เป็น <Component /> ที่ประกาศในนี้
    // เพราะทุกครั้งที่ re-render (timer ทุก 1 วินาที) React จะ mount ใหม่ทำให้ animation เล่นซ้ำ/กระพริบ
    const renderSyncStatusChip = () => {
        const chipBaseStyles = {
            fontWeight: 600,
            fontSize: '0.8125rem',
            height: 32,
            borderRadius: '16px',
            '& .MuiChip-label': {
                px: 1.5,
                lineHeight: 1.4,
            },
            '& .MuiChip-icon': {
                ml: 1,
            },
        };

        if (syncStatus === "synced" && pendingCount === 0) {
            // ปกติ: เขียวนิ่ง / เพิ่งบันทึก: pulse 1.4 วินาที (2 รอบ x 0.7s)
            return (
                <Chip
                    key="sync-synced"
                    size="small"
                    icon={<CloudDoneIcon className="text-lg" />}
                    label="บันทึกแล้ว"
                    color="success"
                    variant="outlined"
                    sx={{
                        ...chipBaseStyles,
                        borderWidth: 1.5,
                        transition: 'background-color 0.3s ease',
                        backgroundColor: justSaved ? 'rgba(46, 125, 50, 0.10)' : 'transparent',
                        animation: justSaved ? `${savedPulse} 0.7s ease-out 2` : 'none',
                        '&:hover': {
                            backgroundColor: 'rgba(46, 125, 50, 0.08)',
                        },
                    }}
                />
            );
        }

        if (syncStatus === "syncing") {
            return (
                <Fade in timeout={300}>
                    <Chip
                        size="small"
                        icon={
                            <SyncIcon
                                className="text-lg animate-spin"
                                sx={{
                                    animation: 'spin 1s linear infinite',
                                    '@keyframes spin': {
                                        from: { transform: 'rotate(0deg)' },
                                        to: { transform: 'rotate(360deg)' },
                                    },
                                }}
                            />
                        }
                        label="กำลังบันทึก..."
                        color="info"
                        variant="outlined"
                        sx={{
                            ...chipBaseStyles,
                            borderWidth: 1.5,
                        }}
                    />
                </Fade>
            );
        }

        if (syncStatus === "pending") {
            return (
                <Fade in timeout={300}>
                    <Chip
                        size="small"
                        icon={
                            <Box
                                component="span"
                                className="flex items-center justify-center"
                                sx={{
                                    position: 'relative',
                                    width: 28,
                                    height: 28,
                                    ml: 0.5,
                                }}
                            >
                                <Badge
                                    badgeContent={pendingCount}
                                    color="warning"
                                    max={99}
                                    sx={{
                                        '& .MuiBadge-badge': {
                                            fontSize: '0.65rem',
                                            fontWeight: 700,
                                            minWidth: 18,
                                            height: 18,
                                            top: 2,
                                            right: 2,
                                            border: '2px solid #fff',
                                            boxShadow: '0 1px 3px rgba(0,0,0,0.12)',
                                        },
                                    }}
                                >
                                    <CloudQueueIcon className="text-lg text-amber-600" />
                                </Badge>
                            </Box>
                        }
                        label={
                            <span className="whitespace-nowrap">
                                รอบันทึก {pendingCount} รายการ
                            </span>
                        }
                        color="warning"
                        variant="outlined"
                        sx={{
                            ...chipBaseStyles,
                            borderWidth: 1.5,
                            pl: 1,
                            '& .MuiChip-icon': {
                                ml: 0,
                                mr: 0.5,
                            },
                            '& .MuiChip-label': {
                                pl: 1,
                                pr: 1.5,
                            },
                        }}
                    />
                </Fade>
            );
        }

        if (syncStatus === "offline") {
            return (
                <Fade in timeout={300}>
                    <Chip
                        size="small"
                        icon={<CloudOffIcon className="text-lg" />}
                        label={`ออฟไลน์ - เก็บในเครื่อง ${pendingCount} ข้อ`}
                        color="warning"
                        variant="outlined"
                        sx={{
                            ...chipBaseStyles,
                            borderWidth: 1.5,
                        }}
                    />
                </Fade>
            );
        }

        if (syncStatus === "error") {
            return (
                <Fade in timeout={300}>
                    <Chip
                        size="small"
                        icon={<CloudOffIcon className="text-lg" />}
                        label="ยังบันทึกไม่สำเร็จ - แตะเพื่อลองใหม่"
                        color="error"
                        variant="outlined"
                        onClick={handleRetrySync}
                        sx={{
                            ...chipBaseStyles,
                            borderWidth: 1.5,
                            cursor: 'pointer',
                            transition: 'all 0.2s ease',
                            '&:hover': {
                                backgroundColor: 'rgba(211, 47, 47, 0.08)',
                                transform: 'scale(1.02)',
                            },
                            '&:active': {
                                transform: 'scale(0.98)',
                            },
                        }}
                    />
                </Fade>
            );
        }

        return null;
    };

    return (
        <Box
            sx={{
                background: `linear-gradient(180deg, ${alpha(theme.palette.primary.main, 0.03)} 0%, #f8f9fa 100%)`,
                minHeight: '100vh',
                pb: 12,
                userSelect: "none",
                WebkitUserSelect: "none",
                WebkitTouchCallout: "none",
            }}
        >

            <Paper
                elevation={0}
                sx={{
                    mx: { xs: 1.5, sm: 2 },
                    mt: { xs: 1.5, sm: 2 },
                    p: { xs: 2.5, sm: 3 },
                    borderRadius: 4,
                    position: 'relative',
                    overflow: 'hidden',
                    border: `1px solid ${alpha(theme.palette.primary.main, 0.1)}`,
                }}
            >
                {/* Gradient top bar */}
                <Box
                    sx={{
                        height: 5,
                        width: '100%',
                        position: 'absolute',
                        top: 0,
                        left: 0,
                        background: `linear-gradient(90deg, ${theme.palette.primary.main}, ${theme.palette.secondary.main})`,
                    }}
                />

                <Stack
                    direction={{ xs: 'column', sm: 'row' }}
                    alignItems={{ xs: 'flex-start', sm: 'center' }}
                    spacing={2}
                >
                    <Avatar
                        sx={{
                            width: { xs: 48, sm: 56 },
                            height: { xs: 48, sm: 56 },
                            bgcolor: alpha(theme.palette.primary.main, 0.1),
                            color: 'primary.main',
                        }}
                    >
                        <SchoolIcon sx={{ fontSize: { xs: 24, sm: 28 } }} />
                    </Avatar>

                    <Box sx={{ flex: 1, minWidth: 0 }}>
                        <Typography
                            sx={{
                                fontSize: { xs: '1.25rem', sm: '1.5rem' },
                                fontWeight: 700,
                                color: 'text.primary',
                                lineHeight: 1.3,
                            }}
                        >
                            {exam.form.title}
                        </Typography>
                        <Typography
                            variant="body2"
                            sx={{ mt: 0.5, color: 'text.secondary' }}
                        >
                            {exam.form.description}
                        </Typography>

                        {/* Question count & Save Status */}
                        <Stack
                            direction="row"
                            spacing={1.5}
                            alignItems="center"
                            sx={{ mt: 1.5 }}
                            flexWrap="wrap"
                        >
                            <Chip
                                size="small"
                                label={`${questions_count} ข้อ`}
                                color="primary"
                                variant="outlined"
                                sx={{ fontWeight: 600 }}
                            />
                            {time_limit_minutes ? (
                                <Chip
                                    size="small"
                                    label={`เวลาสอบ ${time_limit_minutes} นาที`}
                                    color="warning"
                                    variant="outlined"
                                    sx={{ fontWeight: 600 }}
                                />
                            ) : null}

                            {/* {show && renderSyncStatusChip()} */}
                        </Stack>
                    </Box>
                </Stack>
            </Paper>


            {!show && !showResumeModal && (
                <Fade in timeout={500}>
                    <Box sx={{ px: { xs: 1.5, sm: 2 }, mt: 3 }}>
                        <Paper
                            elevation={0}
                            sx={{
                                p: { xs: 3, sm: 4 },
                                borderRadius: 4,
                                maxWidth: 600,
                                mx: "auto",
                                border: `1px solid ${theme.palette.divider}`,
                            }}
                        >
                            {/* Exam Info */}
                            <Stack spacing={2} sx={{ mb: 3 }}>
                                <Box
                                    sx={{
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: 2,
                                        p: 2,
                                        borderRadius: 2,
                                        bgcolor: alpha(theme.palette.primary.main, 0.04),
                                    }}
                                >
                                    <Avatar
                                        sx={{
                                            bgcolor: alpha(theme.palette.primary.main, 0.1),
                                            color: 'primary.main',
                                        }}
                                    >
                                        <PersonIcon />
                                    </Avatar>
                                    <Box>
                                        <Typography variant="caption" color="text.secondary">
                                            ผู้คุมสอบ
                                        </Typography>
                                        <Typography fontWeight={600}>
                                            {exam.form.owner.name}
                                        </Typography>
                                    </Box>
                                </Box>

                                <Box
                                    sx={{
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: 2,
                                        p: 2,
                                        borderRadius: 2,
                                        bgcolor: alpha(theme.palette.success.main, 0.04),
                                    }}
                                >
                                    <Avatar
                                        sx={{
                                            bgcolor: alpha(theme.palette.success.main, 0.1),
                                            color: 'success.main',
                                        }}
                                    >
                                        <SchoolIcon />
                                    </Avatar>
                                    <Box>
                                        <Typography variant="caption" color="text.secondary">
                                            ผู้เข้าสอบ
                                        </Typography>
                                        <Typography fontWeight={600}>
                                            {auth?.student.name}
                                        </Typography>
                                    </Box>
                                </Box>


                            </Stack>

                            <Divider sx={{ my: 3 }} />

                            {/* Rules Section */}
                            <Box sx={{ mb: 3 }}>
                                <Stack direction="row" alignItems="center" spacing={1} sx={{ mb: 2 }}>
                                    <SecurityIcon color="error" />
                                    <Typography variant="h6" fontWeight={700}>
                                        กติกาการสอบ
                                    </Typography>
                                </Stack>

                                <Stack spacing={1}>
                                    {[
                                        'ห้ามสลับแท็บ / เปิดหน้าต่างใหม่',
                                        'ห้ามปิดโหมดเต็มจอ',
                                        'ห้ามแบ่งหน้าจอ',
                                        'ห้ามใช้หน้าต่างลอย / Smart Sidebar / แชทเฮด Messenger',
                                        'ห้ามเปิด Developer Tools',
                                        'ห้ามคัดลอกข้อความ',
                                        'ห้ามแคปหน้าจอ',
                                    ].map((rule, index) => (
                                        <Box
                                            key={index}
                                            sx={{
                                                display: 'flex',
                                                alignItems: 'center',
                                                gap: 1.5,
                                                p: 1.5,
                                                borderRadius: 2,
                                                bgcolor: alpha(theme.palette.error.main, 0.04),
                                                border: `1px solid ${alpha(theme.palette.error.main, 0.1)}`,
                                            }}
                                        >
                                            <BlockIcon
                                                sx={{
                                                    fontSize: 18,
                                                    color: 'error.main',
                                                }}
                                            />
                                            <Typography
                                                variant="body2"
                                                sx={{ color: 'text.secondary' }}
                                            >
                                                {rule}
                                            </Typography>
                                        </Box>
                                    ))}
                                </Stack>
                            </Box>

                            <Alert
                                severity="error"
                                variant="outlined"
                                icon={<WarningAmberIcon />}
                                sx={{ mb: 2, borderRadius: 2 }}
                            >
                                <Typography variant="body2" fontWeight={700} sx={{ mb: 0.5 }}>
                                    ปิดแชทเฮด (Chat Heads) ของ Messenger ทุกครั้งก่อนกดเริ่มทำข้อสอบ
                                </Typography>
                                <Typography variant="body2">
                                    รวมถึงปิดหน้าต่างลอย บับเบิลแชท และ Smart Sidebar ทั้งหมด หากแตะหรือมีหน้าต่างเหล่านี้เด้งขึ้นมาระหว่างสอบ
                                    ระบบจะนับเป็นการทุจริตทันที
                                </Typography>
                                <Typography variant="caption" color="text.secondary" component="p" sx={{ mt: 0.5 }}>
                                    วิธีปิด: แอป Messenger → แตะรูปโปรไฟล์ → ปิด "แชทเฮด / Bubbles" หรือ ตั้งค่าโทรศัพท์ → การแจ้งเตือน → ปิด "บับเบิล"
                                </Typography>
                            </Alert>

                            <Alert
                                severity="warning"
                                variant="outlined"
                                icon={<WarningAmberIcon />}
                                sx={{
                                    mb: 3,
                                    borderRadius: 2,
                                    '& .MuiAlert-message': {
                                        fontWeight: 500,
                                    },
                                }}
                            >
                                โปรดอ่านกติกาให้เข้าใจก่อนเริ่มทำข้อสอบ
                            </Alert>

                            {inAppBrowser && (
                                <Alert severity="error" variant="outlined" sx={{ mb: 2, borderRadius: 2 }}>
                                    ไม่อนุญาตให้ทำข้อสอบผ่านเบราว์เซอร์ของ Messenger หรือ LINE กรุณาเปิดลิงก์นี้ด้วย Chrome หรือ Safari
                                </Alert>
                            )}

                            {exam_closed && (
                                <Alert severity="warning" variant="outlined" sx={{ mb: 2, borderRadius: 2 }}>
                                    การสอบนี้ปิดแล้ว เนื่องจากอาจารย์เผยแพร่ผลสอบไปแล้ว
                                </Alert>
                            )}

                            {/* Start Button */}
                            <Button
                                variant="contained"
                                size="large"
                                fullWidth
                                startIcon={auth?.student.status === 'banned' ? <BlockIcon /> : <PlayArrowIcon />}
                                disabled={auth?.student.status === 'banned' || isStarting || !!exam_closed || !!inAppBrowser}
                                onClick={handleStartExam}
                                sx={{
                                    py: 1.5,
                                    borderRadius: 3,
                                    fontSize: '1.1rem',
                                    fontWeight: 600,
                                    boxShadow: auth?.student.status === 'banned'
                                        ? 'none'
                                        : `0 8px 24px ${alpha(theme.palette.primary.main, 0.35)}`,
                                    '&:hover': {
                                        boxShadow: `0 12px 32px ${alpha(theme.palette.primary.main, 0.45)}`,
                                    },
                                }}
                            >
                                {auth?.student.status === 'banned'
                                    ? "คุณถูกระงับการสอบ"
                                    : isStarting
                                        ? "กำลังเริ่ม..."
                                        : "เริ่มทำข้อสอบ"}
                            </Button>
                        </Paper>
                    </Box>
                </Fade>
            )}

            {show && (
                <Box sx={{ maxWidth: 700, mx: 'auto', mt: 3, px: { xs: 1.5, sm: 2 } }}>
                    {/* แถบแสดงความคืบหน้าการทำข้อสอบ */}
                    <Paper
                        elevation={0}
                        sx={{
                            p: 2,
                            mb: 2,
                            borderRadius: 3,
                            border: `1px solid ${theme.palette.divider}`,
                        }}
                    >
                        <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1 }}>
                            <Typography variant="body2" color="text.secondary">
                                ความคืบหน้าการทำข้อสอบ
                            </Typography>
                            <Stack direction="row" spacing={1} alignItems="center">
                                {renderSyncStatusChip()}
                                <Typography variant="body2" fontWeight={700} color="primary.main">
                                    ตอบแล้ว {answeredCount}/{questions_count} ข้อ
                                </Typography>
                            </Stack>
                        </Stack>
                        <LinearProgress
                            variant="determinate"
                            value={questions_count > 0 ? (answeredCount / questions_count) * 100 : 0}
                            sx={{
                                height: 8,
                                borderRadius: 4,
                                bgcolor: alpha(theme.palette.primary.main, 0.1),
                            }}
                        />
                    </Paper>

                    {/* Offline Alert */}
                    {(!isOnline || syncStatus === "offline") && (
                        <Zoom in>
                            <Alert
                                severity="warning"
                                variant="outlined"
                                icon={<CloudOffIcon />}
                                sx={{ mb: 2, borderRadius: 3 }}
                            >
                                ขณะนี้ไม่ได้เชื่อมต่ออินเทอร์เน็ต ทำข้อสอบต่อได้ตามปกติ
                                {pendingCount > 0 ? ` คำตอบ ${pendingCount} ข้อถูกเก็บไว้ในเครื่องนี้แล้ว` : ''}{' '}
                                และจะบันทึกให้อัตโนมัติเมื่อเชื่อมต่อได้ (กรุณาอย่าล้างข้อมูลเบราว์เซอร์หรือเปลี่ยนเครื่อง)
                            </Alert>
                        </Zoom>
                    )}

                    {/* Sync Error Alert */}
                    {isOnline && syncStatus === "error" && (
                        <Zoom in>
                            <Alert
                                severity="error"
                                variant="outlined"
                                icon={<CloudOffIcon />}
                                action={
                                    <Button color="inherit" size="small" onClick={handleRetrySync}>
                                        ลองอีกครั้ง
                                    </Button>
                                }
                                sx={{
                                    mb: 2,
                                    borderRadius: 3,
                                }}
                            >
                                {syncErrorMessage || 'ยังบันทึกคำตอบไม่สำเร็จ'} ({pendingCount} ข้อเก็บไว้ในเครื่องแล้ว ไม่หาย)
                            </Alert>
                        </Zoom>
                    )}

                    {/* Time's up Alert */}
                    {isLocked && (
                        <Zoom in>
                            <Alert
                                severity="error"
                                variant="filled"
                                icon={<AccessTimeIcon />}
                                sx={{
                                    mb: 3,
                                    borderRadius: 3,
                                    '& .MuiAlert-message': {
                                        fontWeight: 600,
                                    },
                                }}
                            >
                                หมดเวลาสอบแล้ว! ระบบกำลังส่งคำตอบอัตโนมัติ...
                            </Alert>
                        </Zoom>
                    )}

                    {/* Safe Refresh Button */}
                    <Tooltip title="รีเฟรชหน้าเว็บเพื่อแก้ปัญหา (ไม่นับเป็นการโกง)">
                        <IconButton
                            onClick={handleSafeRefresh}
                            sx={{
                                bgcolor: alpha(theme.palette.info.main, 0.08),
                                color: 'info.main',
                                mb: 2,
                                border: `1px solid ${alpha(theme.palette.info.main, 0.2)}`,
                                '&:hover': {
                                    bgcolor: alpha(theme.palette.info.main, 0.15),
                                },
                            }}
                        >
                            <RefreshIcon />
                        </IconButton>
                    </Tooltip>

                    {/* Questions (แสดงทีละข้อ) */}
                    <Box ref={questionTopRef} sx={{ scrollMarginTop: 16 }} />
                    {questions.map((q: any, index: number) => index !== safeIndex ? null : (
                        <Fade in timeout={250} key={q.id}>
                            <Paper
                                elevation={0}
                                sx={{
                                    p: { xs: 2.5, sm: 3 },
                                    borderRadius: 3,
                                    mb: 2,
                                    opacity: isLocked ? 0.6 : 1,
                                    pointerEvents: isLocked ? 'none' : 'auto',
                                    border: `1px solid ${answers[q.id]
                                        ? alpha(theme.palette.success.main, 0.3)
                                        : theme.palette.divider
                                        }`,
                                    bgcolor: answers[q.id]
                                        ? alpha(theme.palette.success.main, 0.02)
                                        : 'background.paper',
                                    transition: 'all 0.2s ease',
                                }}
                            >
                                {/* Question Header */}
                                <Stack
                                    direction="row"
                                    alignItems="flex-start"
                                    justifyContent="space-between"
                                    spacing={1}
                                    sx={{ mb: 2 }}
                                >
                                    <Box sx={{ flex: 1 }}>
                                        <Stack direction="row" alignItems="center" spacing={1} sx={{ mb: 1 }}>
                                            <Avatar
                                                sx={{
                                                    width: 28,
                                                    height: 28,
                                                    fontSize: '0.875rem',
                                                    fontWeight: 700,
                                                    bgcolor: answers[q.id]
                                                        ? 'success.main'
                                                        : 'primary.main',
                                                }}
                                            >
                                                {index + 1}
                                            </Avatar>
                                            <Chip
                                                size="small"
                                                icon={q.question.question_type === "choice"
                                                    ? <RadioButtonCheckedIcon sx={{ fontSize: 14 }} />
                                                    : <EditNoteIcon sx={{ fontSize: 14 }} />
                                                }
                                                label={q.question.question_type === "choice" ? "เลือกตอบ" : "เขียนตอบ"}
                                                color={q.question.question_type === "choice" ? "primary" : "secondary"}
                                                variant="outlined"
                                                sx={{ fontWeight: 500, height: 24 }}
                                            />
                                            {q.question.point && (
                                                <Chip
                                                    size="small"
                                                    label={`${q.question.point} คะแนน`}
                                                    variant="outlined"
                                                    sx={{ fontWeight: 500, height: 24 }}
                                                />
                                            )}
                                        </Stack>

                                        <Typography
                                            sx={{
                                                fontSize: { xs: '1rem', sm: '1.1rem' },
                                                fontWeight: 600,
                                                lineHeight: 1.5,
                                                color: 'text.primary',
                                            }}
                                        >
                                            {q.question.question_text}
                                        </Typography>

                                        {q.question.description && (
                                            <Typography
                                                variant="body2"
                                                sx={{ mt: 1, color: 'text.secondary' }}
                                            >
                                                {q.question.description}
                                            </Typography>
                                        )}

                                        {q.question.image_url && (
                                            <Box sx={{ mt: 2 }}>
                                                <Box
                                                    component="img"
                                                    src={q.question.image_url}
                                                    alt={`รูปประกอบคำถามข้อที่ ${index + 1}`}
                                                    sx={{
                                                        maxHeight: 320,
                                                        maxWidth: "100%",
                                                        objectFit: "contain",
                                                        borderRadius: 2,
                                                        border: `1px solid ${theme.palette.divider}`,
                                                    }}
                                                />
                                            </Box>
                                        )}
                                    </Box>

                                    {/* Answered indicator */}
                                    {answers[q.id] && (
                                        <Tooltip title="ตอบแล้ว">
                                            <CheckCircleIcon
                                                sx={{
                                                    color: 'success.main',
                                                    fontSize: 24,
                                                }}
                                            />
                                        </Tooltip>
                                    )}
                                </Stack>

                                {/* Multiple Choice */}
                                {q.question.question_type === "choice" && (
                                    <RadioGroup
                                        value={answers[q.id] || ""}
                                        onChange={(e) => handleAnswerChange(q.id, e.target.value, 100)}
                                    >
                                        <Stack spacing={1}>
                                            {q.question.choices.map((c, cIndex: number) => (
                                                <Paper
                                                    key={c.id}
                                                    elevation={0}
                                                    sx={{
                                                        p: 0,
                                                        borderRadius: 2,
                                                        border: `1px solid ${answers[q.id] === c.id
                                                            ? theme.palette.primary.main
                                                            : theme.palette.divider
                                                            }`,
                                                        bgcolor: answers[q.id] === c.id
                                                            ? alpha(theme.palette.primary.main, 0.04)
                                                            : 'transparent',
                                                        transition: 'all 0.2s ease',
                                                        '&:hover': {
                                                            borderColor: theme.palette.primary.main,
                                                            bgcolor: alpha(theme.palette.primary.main, 0.02),
                                                        },
                                                    }}
                                                >
                                                    <FormControlLabel
                                                        value={c.id}
                                                        control={
                                                            <Radio
                                                                disabled={isLocked}
                                                                sx={{ ml: 1 }}
                                                            />
                                                        }
                                                        label={
                                                            <Typography
                                                                sx={{
                                                                    py: 1.5,
                                                                    pr: 2,
                                                                    fontWeight: answers[q.id] === c.id ? 600 : 400,
                                                                }}
                                                            >
                                                                <Box component="span" sx={{ fontWeight: 600, mr: 1, color: 'text.secondary' }}>
                                                                    {choiceLabel(cIndex)}.
                                                                </Box>
                                                                {c.choice_text}
                                                            </Typography>
                                                        }
                                                        sx={{
                                                            m: 0,
                                                            width: '100%',
                                                        }}
                                                    />
                                                </Paper>
                                            ))}
                                        </Stack>
                                    </RadioGroup>
                                )}

                                {/* Text Answer */}
                                {q.question.question_type === "answer" && (
                                    <TextField
                                        fullWidth
                                        multiline
                                        minRows={3}
                                        maxRows={10}
                                        placeholder="พิมพ์คำตอบของคุณที่นี่..."
                                        value={answers[q.id] || ""}
                                        disabled={isLocked}
                                        onChange={(e) => handleAnswerChange(q.id, e.target.value)}
                                        sx={{
                                            '& .MuiOutlinedInput-root': {
                                                borderRadius: 2,
                                                bgcolor: alpha(theme.palette.grey[500], 0.02),
                                                '&:hover': {
                                                    bgcolor: alpha(theme.palette.grey[500], 0.04),
                                                },
                                                '&.Mui-focused': {
                                                    bgcolor: 'background.paper',
                                                },
                                            },
                                        }}
                                    />
                                )}
                            </Paper>
                        </Fade>
                    ))}

                    {/* ปุ่มเลื่อนข้อ + ตารางเลขข้อ */}
                    {totalQuestions > 0 && (
                        <Paper
                            elevation={0}
                            sx={{ p: 2, mb: 2, borderRadius: 3, border: `1px solid ${theme.palette.divider}` }}
                        >
                            <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1.5 }}>
                                <Button
                                    variant="outlined"
                                    startIcon={<NavigateBeforeIcon />}
                                    disabled={safeIndex === 0}
                                    onClick={() => goToQuestion(safeIndex - 1)}
                                    sx={{ borderRadius: 2, flex: 1 }}
                                >
                                    ข้อก่อนหน้า
                                </Button>
                                <Typography variant="body2" fontWeight={700} sx={{ px: 1, whiteSpace: 'nowrap' }}>
                                    ข้อ {safeIndex + 1} / {totalQuestions}
                                </Typography>
                                <Button
                                    variant="contained"
                                    endIcon={<NavigateNextIcon />}
                                    disabled={safeIndex >= totalQuestions - 1}
                                    onClick={() => goToQuestion(safeIndex + 1)}
                                    sx={{ borderRadius: 2, flex: 1, boxShadow: 'none' }}
                                >
                                    ข้อถัดไป
                                </Button>
                            </Stack>

                            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1 }}>
                                แตะเลขข้อเพื่อไปยังข้อนั้น (สีเขียว = ตอบแล้ว)
                            </Typography>
                            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75 }}>
                                {questions.map((q: any, i: number) => {
                                    const value = (answers as Record<string, any>)[q.id];
                                    const answered = !!(value && value.toString().trim() !== '');
                                    const current = i === safeIndex;
                                    return (
                                        <Button
                                            key={q.id}
                                            size="small"
                                            onClick={() => goToQuestion(i)}
                                            variant={current ? 'contained' : 'outlined'}
                                            color={answered ? 'success' : current ? 'primary' : 'inherit'}
                                            sx={{
                                                minWidth: 40,
                                                height: 36,
                                                p: 0,
                                                borderRadius: 1.5,
                                                fontWeight: 700,
                                                boxShadow: 'none',
                                                borderColor: answered || current ? undefined : theme.palette.divider,
                                                bgcolor: answered && !current ? alpha(theme.palette.success.main, 0.08) : undefined,
                                            }}
                                        >
                                            {i + 1}
                                        </Button>
                                    );
                                })}
                            </Box>
                        </Paper>
                    )}

                    {/* Errors */}
                    {errors.not_complete && (
                        <Alert
                            severity="error"
                            variant="outlined"
                            sx={{ mb: 2, borderRadius: 2 }}
                        >
                            {errors.not_complete}
                        </Alert>
                    )}

                    {errors.exam && (
                        <Alert
                            severity="error"
                            variant="outlined"
                            sx={{ mb: 2, borderRadius: 2 }}
                        >
                            {errors.exam}
                        </Alert>
                    )}

                    {/* Submit Button */}
                    <Paper
                        elevation={0}
                        sx={{
                            p: 2,
                            borderRadius: 3,
                            border: `1px solid ${theme.palette.divider}`,
                            bgcolor: alpha(theme.palette.success.main, 0.02),
                        }}
                    >
                        <Stack
                            direction={{ xs: 'column', sm: 'row' }}
                            alignItems="center"
                            justifyContent="space-between"
                            spacing={2}
                        >
                            <Box>
                                <Typography variant="body2" color="text.secondary">
                                    ตอบแล้ว {answeredCount} จาก {questions_count} ข้อ
                                </Typography>
                                {answeredCount < questions_count && (
                                    <Typography variant="caption" color="warning.main">
                                        ยังมีคำถามที่ยังไม่ได้ตอบ
                                    </Typography>
                                )}
                                {pendingCount > 0 && (
                                    <Typography variant="caption" color="info.main" sx={{ display: 'block' }}>
                                        รอบันทึก {pendingCount} ข้อ (จะบันทึกก่อนส่ง)
                                    </Typography>
                                )}
                            </Box>

                            <Button
                                variant="contained"
                                color="success"
                                size="large"
                                endIcon={isLocked || isSubmitting ? <CircularProgress size={20} color="inherit" /> : <SendIcon />}
                                onClick={handleSubmit}
                                disabled={isLocked || isSubmitting}
                                sx={{
                                    px: 4,
                                    py: 1.25,
                                    borderRadius: 2,
                                    fontWeight: 600,
                                    minWidth: { xs: '100%', sm: 180 },
                                    boxShadow: `0 4px 14px ${alpha(theme.palette.success.main, 0.35)}`,
                                }}
                            >
                                {isLocked || isSubmitting ? 'กำลังส่ง...' : 'ส่งคำตอบ'}
                            </Button>
                        </Stack>
                    </Paper>
                </Box>
            )}

            {/* Scroll to top button */}
            <Zoom in={showScrollTop && show}>
                <IconButton
                    onClick={scrollToTop}
                    sx={{
                        position: 'fixed',
                        bottom: 90,
                        right: 20,
                        bgcolor: 'background.paper',
                        boxShadow: `0 4px 14px ${alpha('#000', 0.15)}`,
                        '&:hover': {
                            bgcolor: 'background.paper',
                        },
                    }}
                >
                    <KeyboardArrowUpIcon />
                </IconButton>
            </Zoom>


            <Backdrop
                open={showResumeModal}
                sx={{
                    color: '#fff',
                    zIndex: theme => theme.zIndex.drawer + 9999,
                    backdropFilter: 'blur(16px)',
                    bgcolor: 'rgba(0,0,0,0.85)',
                    flexDirection: 'column',
                    p: 3,
                }}
            >
                <Zoom in={showResumeModal}>
                    <Box sx={{ textAlign: 'center', maxWidth: 450 }}>
                        {/* Icon */}
                        <Avatar
                            sx={{
                                width: 100,
                                height: 100,
                                bgcolor: alpha('#2196f3', 0.2),
                                mx: 'auto',
                                mb: 3,
                            }}
                        >
                            <BuildIcon sx={{ fontSize: 50, color: '#2196f3' }} />
                        </Avatar>

                        <Typography
                            variant="h4"
                            fontWeight={800}
                            sx={{
                                mb: 1,
                                background: 'linear-gradient(90deg, #2196f3, #00bcd4)',
                                backgroundClip: 'text',
                                WebkitBackgroundClip: 'text',
                                WebkitTextFillColor: 'transparent',
                            }}
                        >
                            รีเฟรชสำเร็จ
                        </Typography>

                        <Typography
                            variant="h6"
                            sx={{ mb: 3, color: alpha('#fff', 0.8), fontWeight: 500 }}
                        >
                            หน้าเว็บถูกโหลดใหม่เรียบร้อยแล้ว
                        </Typography>

                        <Alert
                            severity="info"
                            variant="filled"
                            icon={<RefreshIcon />}
                            sx={{
                                mb: 3,
                                borderRadius: 3,
                                textAlign: 'left',
                            }}
                        >
                            คุณได้กดปุ่มรีเฟรชเพื่อแก้ไขปัญหา การดำเนินการนี้ไม่ถูกนับเป็นการทุจริต คำตอบที่บันทึกไว้ก่อนหน้ายังคงอยู่
                        </Alert>

                        <Paper
                            elevation={0}
                            sx={{
                                p: 2.5,
                                borderRadius: 3,
                                bgcolor: alpha('#fff', 0.05),
                                border: `1px solid ${alpha('#fff', 0.1)}`,
                                mb: 3,
                            }}
                        >
                            <Typography
                                variant="body2"
                                sx={{ color: alpha('#fff', 0.7), mb: 2.5 }}
                            >
                                กดปุ่มด้านล่างเพื่อเข้าสู่โหมดเต็มจอและทำข้อสอบต่อ
                            </Typography>

                            <Button
                                variant="contained"
                                size="large"
                                startIcon={<PlayArrowIcon />}
                                onClick={handleResumeExam}
                                sx={{
                                    borderRadius: 2,
                                    px: 5,
                                    py: 1.5,
                                    fontWeight: 700,
                                    fontSize: '1.1rem',
                                    boxShadow: `0 8px 24px ${alpha('#2196f3', 0.4)}`,
                                    '&:hover': {
                                        boxShadow: `0 12px 32px ${alpha('#2196f3', 0.5)}`,
                                    },
                                }}
                            >
                                ทำข้อสอบต่อ
                            </Button>
                        </Paper>
                    </Box>
                </Zoom>
            </Backdrop>


            <InAppBrowserGuard kind={inAppBrowser} />

            {/* ลายน้ำระบุตัวตนทั่วหน้าจอข้อสอบ (ไม่บังการคลิก) */}
            {show && watermarkBg && (
                <Box
                    aria-hidden
                    sx={{
                        position: 'fixed',
                        inset: 0,
                        zIndex: 1250,
                        pointerEvents: 'none',
                        backgroundImage: watermarkBg,
                        backgroundRepeat: 'repeat',
                        userSelect: 'none',
                        '@media print': { display: 'none' },
                    }}
                />
            )}

            {/* ม่านดำบดบังข้อสอบเมื่อหน้าสอบเสีย focus */}
            {show && curtain && (
                <Box
                    role="alert"
                    sx={{
                        position: 'fixed',
                        inset: 0,
                        zIndex: 11100,
                        bgcolor: 'rgba(0, 0, 0, 0.94)',
                        backdropFilter: 'blur(24px)',
                        WebkitBackdropFilter: 'blur(24px)',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                        textAlign: 'center',
                        color: '#fff',
                        p: 3,
                        userSelect: 'none',
                    }}
                >
                    <VisibilityOffIcon sx={{ fontSize: 56, mb: 2, opacity: 0.85 }} />
                    <Typography variant="h6" fontWeight={700} sx={{ mb: 1 }}>
                        ซ่อนข้อสอบชั่วคราว
                    </Typography>
                    <Typography variant="body2" sx={{ opacity: 0.8, maxWidth: 360 }}>
                        หน้าสอบไม่ได้อยู่ในโฟกัส กรุณาปิดแชทเฮด / หน้าต่างลอย แล้วแตะที่หน้าจอนี้เพื่อกลับมาทำข้อสอบ
                    </Typography>
                </Box>
            )}

            {show && deadlineMs !== null && timeLeft !== null && (
                <ExamTimer
                    hours={hours}
                    minutes={minutes}
                    seconds={seconds}
                    danger={danger}
                    totalQuestions={questions_count}
                    answeredQuestions={answeredCount}
                />
            )}

            <Snackbar
                open={!!submitIssue}
                anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
            >
                <Alert severity="warning" variant="filled" sx={{ width: '100%' }}>
                    {submitIssue}
                </Alert>
            </Snackbar>

            <Snackbar
                open={!!extensionNotice}
                autoHideDuration={6000}
                onClose={() => setExtensionNotice(null)}
                anchorOrigin={{ vertical: 'top', horizontal: 'center' }}
            >
                <Alert severity="info" variant="filled" onClose={() => setExtensionNotice(null)} sx={{ width: '100%' }}>
                    {extensionNotice}
                </Alert>
            </Snackbar>

            <Backdrop
                open={cheatPause}
                sx={{
                    color: '#fff',
                    zIndex: theme => theme.zIndex.drawer + 9999,
                    backdropFilter: 'blur(16px)',
                    bgcolor: 'rgba(0,0,0,0.85)',
                    flexDirection: 'column',
                    p: 3,
                }}
            >
                <Zoom in={cheatPause}>
                    <Box sx={{ textAlign: 'center', maxWidth: 450 }}>

                        <Avatar
                            sx={{
                                width: 100,
                                height: 100,
                                bgcolor: alpha('#f44336', 0.2),
                                mx: 'auto',
                                mb: 3,
                                animation: 'pulse 2s ease-in-out infinite',
                                '@keyframes pulse': {
                                    '0%, 100%': {
                                        transform: 'scale(1)',
                                        boxShadow: `0 0 0 0 ${alpha('#f44336', 0.4)}`,
                                    },
                                    '50%': {
                                        transform: 'scale(1.05)',
                                        boxShadow: `0 0 0 20px ${alpha('#f44336', 0)}`,
                                    },
                                },
                            }}
                        >
                            <WarningAmberIcon sx={{ fontSize: 50, color: '#f44336' }} />
                        </Avatar>

                        <Typography
                            variant="h4"
                            fontWeight={800}
                            sx={{
                                mb: 1,
                                background: 'linear-gradient(90deg, #f44336, #ff9800)',
                                backgroundClip: 'text',
                                WebkitBackgroundClip: 'text',
                                WebkitTextFillColor: 'transparent',
                            }}
                        >
                            ตรวจพบการโกง
                        </Typography>

                        <Typography
                            variant="h6"
                            sx={{ mb: 3, color: '#ffc107', fontWeight: 500 }}
                        >
                            รอครูคุมสอบตัดสินใจ...
                        </Typography>

                        <Alert
                            severity="error"
                            variant="filled"
                            sx={{
                                mb: 4,
                                borderRadius: 3,
                                textAlign: 'left',
                            }}
                        >
                            คุณได้ละเมิดกติกาการสอบ ({cheatReasonText(lastCheatReason)}) ระบบได้บันทึกประวัติและแจ้งครูคุมสอบเรียบร้อยแล้ว
                        </Alert>

                        <Paper
                            elevation={0}
                            sx={{
                                p: 2.5,
                                borderRadius: 3,
                                bgcolor: alpha('#fff', 0.05),
                                border: `1px solid ${alpha('#fff', 0.1)}`,
                                mb: 3,
                            }}
                        >
                            <Typography
                                variant="body2"
                                sx={{ color: alpha('#fff', 0.7), mb: 2 }}
                            >
                                หากครูปลดแบนแล้ว ให้กดปุ่มด้านล่างเพื่อกลับเข้าสู่การสอบ
                            </Typography>

                            <Button
                                variant="contained"
                                size="large"
                                startIcon={<RefreshIcon />}
                                onClick={async () => {
                                    if (document.fullscreenElement) {
                                        await document.exitFullscreen();
                                    }
                                    window.location.reload();
                                }}
                                sx={{
                                    borderRadius: 2,
                                    px: 4,
                                    py: 1.25,
                                    fontWeight: 600,
                                }}
                            >
                                รีเฟรชหน้าเว็บ
                            </Button>
                        </Paper>
                    </Box>
                </Zoom>
            </Backdrop>
        </Box>
    );
}