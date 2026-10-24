import { useEffect, useState } from "react";

export default function ExamPage() {
    const [started, setStarted] = useState(false);

    useEffect(() => {
        if (!started) return;

        // ป้องกันออก fullscreen
        const handleFullscreenChange = () => {
            if (!document.fullscreenElement) {
                alert("ออกจากโหมดเต็มจอ ระบบจะรีเซ็ตแบบทดสอบ");
                window.location.reload();
            }
        };

        // ป้องกันสลับแท็บ
        const handleVisibilityChange = () => {
            if (document.visibilityState === "hidden") {
                alert("ห้ามสลับแท็บระหว่างการทำแบบทดสอบ!");
                window.location.reload();
            }
        };

        // ป้องกันการคลิกขวา
        const handleContextMenu = (e) => {
            e.preventDefault();
        };

        // ป้องกันการคัดลอก / วาง / ตัด / ลากข้อความ
        const preventDefaultAction = (e) => {
            e.preventDefault();
        };

        // ป้องกันการกดคีย์ลัด เช่น Ctrl+C / Ctrl+V / Ctrl+Shift+I / F12
        const handleKeyDown = (e) => {
            if (
                e.ctrlKey ||
                e.metaKey ||
                e.key === "F12" ||
                e.key === "I" && e.ctrlKey && e.shiftKey
            ) {
                e.preventDefault();
                alert("ห้ามใช้คีย์ลัดระหว่างทำแบบทดสอบ!");
            }
        };

        // ล็อกทุก event
        document.addEventListener("fullscreenchange", handleFullscreenChange);
        document.addEventListener("visibilitychange", handleVisibilityChange);
        document.addEventListener("contextmenu", handleContextMenu);
        document.addEventListener("copy", preventDefaultAction);
        document.addEventListener("cut", preventDefaultAction);
        document.addEventListener("paste", preventDefaultAction);
        document.addEventListener("selectstart", preventDefaultAction);
        document.addEventListener("dragstart", preventDefaultAction);
        document.addEventListener("keydown", handleKeyDown);

        // cleanup
        return () => {
            document.removeEventListener("fullscreenchange", handleFullscreenChange);
            document.removeEventListener("visibilitychange", handleVisibilityChange);
            document.removeEventListener("contextmenu", handleContextMenu);
            document.removeEventListener("copy", preventDefaultAction);
            document.removeEventListener("cut", preventDefaultAction);
            document.removeEventListener("paste", preventDefaultAction);
            document.removeEventListener("selectstart", preventDefaultAction);
            document.removeEventListener("dragstart", preventDefaultAction);
            document.removeEventListener("keydown", handleKeyDown);
        };
    }, [started]);

    // เข้าสู่ fullscreen
    const enterFullscreen = () => {
        const el = document.documentElement;
        if (el.requestFullscreen) el.requestFullscreen();
        else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen();
        else if (el.msRequestFullscreen) el.msRequestFullscreen();
        setStarted(true);
    };

    return (
        <div className="min-h-screen flex flex-col items-center justify-center bg-gray-100 text-center select-none">
            {!started ? (
                <div className="p-6 bg-white rounded-lg shadow-md">
                    <h1 className="text-2xl font-bold mb-3">เริ่มทำแบบทดสอบ</h1>
                    <p className="text-gray-600 mb-4">
                        เมื่อเริ่มทำ ระบบจะเข้าสู่โหมดเต็มจอ (fullscreen) <br />
                        หากออกจากโหมดนี้ หรือสลับแท็บ ระบบจะรีเฟรชอัตโนมัติ
                    </p>
                    <button
                        onClick={enterFullscreen}
                        className="bg-green-600 text-white px-6 py-3 rounded hover:bg-green-700"
                    >
                        เริ่มทำแบบทดสอบ
                    </button>
                </div>
            ) : (
                <div className="w-full max-w-2xl bg-white rounded-lg shadow-md p-6">
                    <h2 className="text-xl font-bold mb-4">ข้อสอบ</h2>
                    <p>คำถาม: 1 + 1 = ?</p>
                    <input
                        className="border rounded px-3 py-2 mt-2 w-full focus:outline-none"
                        placeholder="กรอกคำตอบ..."
                    />
                </div>
            )}
        </div>
    );
}
