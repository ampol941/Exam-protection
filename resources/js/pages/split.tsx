import { useEffect, useState } from "react";
import { UAParser } from 'ua-parser-js';
export default function Split() {
    const [debug, setDebug] = useState({
        screenW: 0,
        screenH: 0,
        viewW: 0,
        viewH: 0,
    });


    const parser = new UAParser();
    const result = parser.getResult();

    const [status, setStatus] = useState("not cheat");

    // อ่านขนาด
    useEffect(() => {
        const updateSize = () => {
            setDebug({
                screenW: screen.width,
                screenH: screen.height,
                viewW: window.innerWidth,
                viewH: window.innerHeight,
            });
        };

        updateSize();
        window.addEventListener("resize", updateSize);

        return () => window.removeEventListener("resize", updateSize);
    }, []);

    // คำนวณ status
    useEffect(() => {
        if (!debug.screenH || !debug.screenW) return;

        const hRatio = debug.viewH / debug.screenH;
        const wRatio = debug.viewW / debug.screenW;

        let nextStatus = "not cheat";
        if (result.device.type == "tablet") {
            if (wRatio <= 0.8) nextStatus = "cheat W";
        }
        if (result.device.type == "mobile") {
            if (hRatio <= 0.5) nextStatus = "cheat H";
        }



        setStatus(nextStatus);
    }, [debug]);

    return (
        <>
            {/* 🔥 Debug Overlay */}
            <div
                style={{
                    position: "fixed",
                    top: 12,
                    right: 12,
                    background: "rgba(0,0,0,0.8)",
                    color: "#0f0",
                    padding: "10px 14px",
                    borderRadius: 8,
                    fontFamily: "monospace",
                    fontSize: 12,
                    zIndex: 99999,
                    pointerEvents: "none",
                }}
            >
                <div>Status: {status}</div>
                <div>
                    Screen: {debug.screenW} × {debug.screenH} ({result.browser.name}) ({result.device.type})
                </div>
                <div>
                    View: {debug.viewW} × {debug.viewH}
                </div>
                <div>H Ratio: {(debug.viewH / debug.screenH).toFixed(2)}</div>
                <div>W Ratio: {(debug.viewW / debug.screenW).toFixed(2)}</div>
            </div>

            {/* Content ยาว */}
            <div style={{ height: "300vh", background: "#f5f5f5" }}>
                เลื่อนลงได้ยาวๆ
            </div>
        </>
    );
}
