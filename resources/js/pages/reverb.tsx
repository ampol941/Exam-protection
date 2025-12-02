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

export default function Reverb() {
    const [messages, setMessages] = useState<string[]>([]);

    useEffect(() => {
        const channel = echo.channel("chat");

        // เมื่อได้รับ event MessageSent ให้เพิ่ม message ลงใน state
        channel.listen(".MessageSent", (e: any) => {
            console.log("📩 Received message:", e.message);
            setMessages((prev) => [...prev, e.message]);
        });

        return () => {
            echo.leaveChannel("chat");
        };
    }, []);

    return (
        <div style={{ padding: 20 }}>
            <h2>💬 Chat Messages</h2>
            <div
                style={{
                    border: "1px solid #ccc",
                    borderRadius: 10,
                    padding: 10,
                    height: 300,
                    overflowY: "auto",
                    background: "#f9f9f9",
                }}
            >
                {messages.length === 0 ? (
                    <p style={{ color: "#999" }}>ยังไม่มีข้อความ</p>
                ) : (
                    messages.map((msg, idx) => (
                        <div
                            key={idx}
                            style={{
                                marginBottom: 8,
                                background: "white",
                                padding: "6px 10px",
                                borderRadius: 8,
                                boxShadow: "0 1px 2px rgba(0,0,0,0.1)",
                            }}
                        >
                            {msg}
                        </div>
                    ))
                )}
            </div>
        </div>
    );
}
