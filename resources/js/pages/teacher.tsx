import { useEffect, useState } from "react";
import Echo from "laravel-echo";
import Pusher from "pusher-js";

window.Pusher = Pusher;

const echo = new Echo({
    broadcaster: "reverb",
    key: import.meta.env.VITE_REVERB_APP_KEY,
    wsHost: import.meta.env.VITE_REVERB_HOST ?? "127.0.0.1",
    wsPort: import.meta.env.VITE_REVERB_PORT ?? 8080,
    forceTLS: false,
    encrypted: false,
    enabledTransports: ["ws"],
});
export default function Teacher() {
    const [cheatLogs, setCheatLogs] = useState<string[]>([]);
    useEffect(() => {
        const channel = echo.channel("forms");

        channel.listen(".FormAction", (e: any) => {
            console.log("การกระทำ", e.action);
            setCheatLogs((prev) => [...prev, { name: e.name, action: e.action }]);
        });

        return () => {
            echo.leaveChannel("forms");
        };
    }, []);
    return (
        <div style={{ padding: 20 }}>
            <h2>📋 รายงานการกระทำผู้เข้าสอบ</h2>
            {cheatLogs.length === 0 ? (
                <p style={{ color: "#999" }}>ยังไม่มีการตรวจพบ</p>
            ) : (
                cheatLogs.map((log, idx) => (
                    <div
                        key={idx}
                        style={{
                            marginBottom: 8,
                            background: "white",
                            padding: "8px 12px",
                            borderRadius: 8,
                            boxShadow: "0 1px 2px rgba(0,0,0,0.1)",
                        }}
                    >
                        <strong>{log.name}</strong> — {log.action}
                    </div>
                ))
            )}
        </div>
    )
}
