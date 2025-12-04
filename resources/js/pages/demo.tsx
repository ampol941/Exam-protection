import { useEffect, useState } from 'react';
import { Button, Box } from "@mui/material";

export default function Demo() {
    const [started, setStarted] = useState(false);

    function onCheat(typeCheat) {
        console.log(typeCheat);
        alert(typeCheat);
    }

    // ฟังก์ชันเข้าสู่ Fullscreen
    const enterFullscreen = async () => {
        try {
            await document.documentElement.requestFullscreen();
            setStarted(true);
        } catch (e) {
            console.error("Fullscreen error:", e);
        }
    };

    useEffect(() => {
        if (!started) return;

        // 1. Fullscreen exit detection
        const checkFullscreen = () => {
            if (!document.fullscreenElement) {
                onCheat("fullscreen-exit");
            }
        };

        // 2. Resize detection
        let lastWidth = window.innerWidth;
        const handleResize = () => {
            if (window.innerWidth < lastWidth * 0.7) {
                onCheat("resize-split");
            }
            if (window.innerHeight < screen.height * 0.6) {
                onCheat("vertical-split");
            }
            lastWidth = window.innerWidth;
        };

        // 3. Visibility detection
        const handleVisibility = () => {
            if (document.hidden) {
                onCheat("hidden-tab-or-split");
            }
        };

        // 4. Window blur
        const blurEvent = () => onCheat("window-lost-focus");

        document.addEventListener("fullscreenchange", checkFullscreen);
        document.addEventListener("visibilitychange", handleVisibility);
        window.addEventListener("resize", handleResize);
        window.addEventListener("blur", blurEvent);

        return () => {
            document.removeEventListener("fullscreenchange", checkFullscreen);
            document.removeEventListener("visibilitychange", handleVisibility);
            window.removeEventListener("resize", handleResize);
            window.removeEventListener("blur", blurEvent);
        };
    }, [started]);

    return (
        <Box
            sx={{
                height: "100vh",
                display: "flex",
                justifyContent: "center",
                alignItems: "center",
                flexDirection: "column",
                gap: 2,
            }}
        >
            {!started && (
                <Button
                    variant="contained"
                    color="primary"
                    size="large"
                    sx={{ fontSize: "1.2rem", paddingX: 4, paddingY: 2 }}
                    onClick={enterFullscreen}
                >
                    เริ่มทำข้อสอบ (เข้าสู่เต็มจอ)
                </Button>
            )}

            {started && (
                <Box sx={{ fontSize: "1.2rem", color: "#333" }}>
                    ระบบตรวจจับการโกงกำลังทำงาน…
                </Box>
            )}
        </Box>
    );
}
