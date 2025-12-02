// hooks/useSessionForm.js
import { useState } from "react";
import dayjs from "dayjs";
import { router } from "@inertiajs/react";
import { enqueueSnackbar } from "notistack";
import { store } from "@/actions/App/Http/Controllers/FormExamController";

export default function useSessionForm(id) {
    const [open, setOpen] = useState(false);
    const [sessionName, setSessionName] = useState("");
    const [startTime, setStartTime] = useState(dayjs());
    const [endTime, setEndTime] = useState(dayjs().add(1, "hour"));

    const copy = (text) => {
        if (navigator.clipboard && window.isSecureContext) {
            // ใช้ clipboard API (Chrome, Android, iOS ใหม่)
            navigator.clipboard.writeText(text)
                .then(() => enqueueSnackbar("คัดลอกลิงก์แล้ว", { variant: "success" }))
                .catch(() => fallbackCopy(text));
        } else {
            // Fallback สำหรับมือถือ/เว็บวิว/HTTP
            fallbackCopy(text);
        }
    };

    const fallbackCopy = (text) => {
        const textarea = document.createElement("textarea");
        textarea.value = text;
        textarea.style.position = "fixed";
        textarea.style.top = "-1000px";
        textarea.style.left = "-1000px";
        document.body.appendChild(textarea);

        textarea.select();
        textarea.setSelectionRange(0, 99999); // สำหรับ iOS

        const success = document.execCommand("copy");
        document.body.removeChild(textarea);

        if (success) {
            enqueueSnackbar("คัดลอกลิงก์แล้ว", { variant: "success" });
        } else {
            enqueueSnackbar("ไม่สามารถคัดลอกได้", { variant: "error" });
        }
    };


    const createSession = () => {
        router.post(store(id).url, {
            title: sessionName,
            start_date: startTime.format("YYYY-MM-DD HH:mm:ss"),
            end_date: endTime.format("YYYY-MM-DD HH:mm:ss"),
        });
        setOpen(false);
    };

    return {
        open, setOpen,
        sessionName, setSessionName,
        startTime, setStartTime,
        endTime, setEndTime,
        copy,
        createSession
    };
}
