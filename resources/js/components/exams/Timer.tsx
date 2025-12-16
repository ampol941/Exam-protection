import { Typography, Paper, Box } from "@mui/material";
import { useTheme, useMediaQuery } from "@mui/material";

export default function ExamTimer({
    hours,
    minutes,
    seconds,
    danger,
}: {
    hours: number;
    minutes: number;
    seconds: number;
    danger?: boolean;
}) {
    const theme = useTheme();
    const isMobile = useMediaQuery(theme.breakpoints.down("sm"));
    const isTablet = useMediaQuery(theme.breakpoints.between("sm", "md"));

    return (
        <Paper
            elevation={0}
            sx={{
                position: "fixed",
                top: isMobile ? 10 : 20,
                right: isMobile ? 10 : 20,
                px: isMobile ? 1.5 : 2.5,
                py: isMobile ? 0.75 : 1.25,
                borderRadius: "999px",
                backdropFilter: "blur(8px)",
                backgroundColor: danger
                    ? "rgba(123, 31, 162, 0.95)"   // ม่วงเข้ม (danger)
                    : "rgba(103, 58, 183, 0.92)", // Google Form purple
                color: "#fff",
                border: "1px solid rgba(255,255,255,0.15)",
                boxShadow: danger
                    ? "0 4px 14px rgba(123,31,162,0.4)"
                    : "0 4px 12px rgba(103,58,183,0.25)",
                zIndex: 1300,
                minWidth: isMobile ? "auto" : 150,
                transition: "all .25s ease",
            }}
        >
            <Box
                display="flex"
                flexDirection="column"
                alignItems="center"
            >
                {!isMobile && (
                    <Typography
                        variant="caption"
                        sx={{
                            opacity: 0.85,
                            letterSpacing: 0.4,
                            fontSize: 11,
                            fontWeight: 500,
                        }}
                    >
                        เวลาที่เหลือ
                    </Typography>
                )}

                <Typography
                    sx={{
                        fontFamily: "Roboto Mono, monospace",
                        fontWeight: 600,
                        fontSize: isMobile
                            ? "0.9rem"
                            : isTablet
                                ? "1.2rem"
                                : "1.35rem",
                        lineHeight: 1.15,
                        letterSpacing: 0.5,
                    }}
                >
                    {String(hours).padStart(2, "0")}:
                    {String(minutes).padStart(2, "0")}:
                    {String(seconds).padStart(2, "0")}
                </Typography>
            </Box>
        </Paper>
    );
}
