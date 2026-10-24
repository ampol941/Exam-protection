import { Typography, Paper, Box, alpha, keyframes } from "@mui/material";
import { useTheme, useMediaQuery } from "@mui/material";
import AccessTimeIcon from '@mui/icons-material/AccessTime';
import WarningAmberIcon from '@mui/icons-material/WarningAmber';

const pulseAnimation = keyframes`
    0%, 100% {
        transform: scale(1);
        box-shadow: 0 4px 20px rgba(211, 47, 47, 0.4);
    }
    50% {
        transform: scale(1.02);
        box-shadow: 0 6px 30px rgba(211, 47, 47, 0.6);
    }
`;

const tickAnimation = keyframes`
    0%, 100% {
        opacity: 1;
    }
    50% {
        opacity: 0.6;
    }
`;

const shakeAnimation = keyframes`
    0%, 100% { transform: translateX(0); }
    10%, 30%, 50%, 70%, 90% { transform: translateX(-2px); }
    20%, 40%, 60%, 80% { transform: translateX(2px); }
`;

export default function ExamTimer({
    hours,
    minutes,
    seconds,
    danger,
    totalQuestions,
    answeredQuestions,
}: {
    hours: number;
    minutes: number;
    seconds: number;
    danger?: boolean;
    totalQuestions?: number;
    answeredQuestions?: number;
}) {
    const theme = useTheme();
    const isMobile = useMediaQuery(theme.breakpoints.down("sm"));
    const isTablet = useMediaQuery(theme.breakpoints.between("sm", "md"));

    const progress = totalQuestions ? Math.round((answeredQuestions || 0) / totalQuestions * 100) : null;

    const isCritical = hours === 0 && minutes === 0 && seconds <= 59;

    return (
        <Paper
            elevation={0}
            sx={{
                position: "fixed",
                top: isMobile ? 12 : 20,
                right: isMobile ? 12 : 20,
                borderRadius: isMobile ? 3 : 4,
                overflow: 'hidden',
                backdropFilter: "blur(12px)",
                backgroundColor: danger
                    ? alpha(theme.palette.error.main, 0.95)
                    : alpha('#1a1a2e', 0.92),
                color: "#fff",
                border: `1px solid ${danger
                    ? alpha(theme.palette.error.light, 0.3)
                    : alpha('#fff', 0.1)}`,
                boxShadow: danger
                    ? `0 8px 32px ${alpha(theme.palette.error.main, 0.5)}`
                    : `0 8px 32px ${alpha('#000', 0.3)}`,
                zIndex: 1300,
                minWidth: isMobile ? 100 : 160,
                transition: "all 0.3s cubic-bezier(0.4, 0, 0.2, 1)",
                animation: danger
                    ? `${pulseAnimation} 1.5s ease-in-out infinite`
                    : 'none',
            }}
        >

            {progress !== null && (
                <Box
                    sx={{
                        height: 3,
                        width: '100%',
                        bgcolor: alpha('#fff', 0.1),
                    }}
                >
                    <Box
                        sx={{
                            height: '100%',
                            width: `${progress}%`,
                            bgcolor: danger
                                ? theme.palette.warning.main
                                : theme.palette.success.main,
                            transition: 'width 0.3s ease',
                        }}
                    />
                </Box>
            )}

            <Box sx={{ px: isMobile ? 1.5 : 2.5, py: isMobile ? 1 : 1.5 }}>

                <Box
                    display="flex"
                    alignItems="center"
                    justifyContent="center"
                    gap={0.5}
                    sx={{ mb: 0.5 }}
                >
                    {danger ? (
                        <WarningAmberIcon
                            sx={{
                                fontSize: isMobile ? 14 : 16,
                                animation: isCritical
                                    ? `${shakeAnimation} 0.5s ease-in-out infinite`
                                    : 'none',
                            }}
                        />
                    ) : (
                        <AccessTimeIcon sx={{ fontSize: isMobile ? 14 : 16, opacity: 0.8 }} />
                    )}
                    <Typography
                        variant="caption"
                        sx={{
                            opacity: 0.9,
                            letterSpacing: 0.5,
                            fontSize: isMobile ? 10 : 11,
                            fontWeight: 600,
                            textTransform: 'uppercase',
                        }}
                    >
                        {danger ? 'เวลาใกล้หมด!' : 'เวลาที่เหลือ'}
                    </Typography>
                </Box>


                <Box
                    display="flex"
                    alignItems="center"
                    justifyContent="center"
                    gap={0.5}
                >
                    <TimeUnit
                        value={hours}
                        isMobile={isMobile}
                        danger={danger}
                        isCritical={isCritical}
                    />
                    <Typography
                        sx={{
                            fontFamily: "'JetBrains Mono', 'Roboto Mono', monospace",
                            fontWeight: 700,
                            fontSize: isMobile ? "1.1rem" : "1.4rem",
                            opacity: 0.7,
                            animation: `${tickAnimation} 1s ease-in-out infinite`,
                        }}
                    >
                        :
                    </Typography>
                    <TimeUnit
                        value={minutes}
                        isMobile={isMobile}
                        danger={danger}
                        isCritical={isCritical}
                    />
                    <Typography
                        sx={{
                            fontFamily: "'JetBrains Mono', 'Roboto Mono', monospace",
                            fontWeight: 700,
                            fontSize: isMobile ? "1.1rem" : "1.4rem",
                            opacity: 0.7,
                            animation: `${tickAnimation} 1s ease-in-out infinite`,
                        }}
                    >
                        :
                    </Typography>
                    <TimeUnit
                        value={seconds}
                        isMobile={isMobile}
                        danger={danger}
                        isCritical={isCritical}
                        isSeconds
                    />
                </Box>

                {progress !== null && !isMobile && (
                    <Typography
                        variant="caption"
                        sx={{
                            display: 'block',
                            textAlign: 'center',
                            mt: 0.5,
                            opacity: 0.7,
                            fontSize: 10,
                        }}
                    >
                        ตอบแล้ว {answeredQuestions}/{totalQuestions} ข้อ
                    </Typography>
                )}
            </Box>
        </Paper>
    );
}

function TimeUnit({
    value,
    isMobile,
    danger,
    isCritical,
    isSeconds = false,
}: {
    value: number;
    isMobile: boolean;
    danger?: boolean;
    isCritical?: boolean;
    isSeconds?: boolean;
}) {
    return (
        <Box
            sx={{
                bgcolor: alpha('#fff', 0.1),
                borderRadius: 1,
                px: isMobile ? 0.75 : 1,
                py: 0.25,
                minWidth: isMobile ? 28 : 36,
                textAlign: 'center',
                animation: isSeconds && isCritical
                    ? `${tickAnimation} 1s ease-in-out infinite`
                    : 'none',
            }}
        >
            <Typography
                sx={{
                    fontFamily: "'JetBrains Mono', 'Roboto Mono', monospace",
                    fontWeight: 700,
                    fontSize: isMobile ? "1.1rem" : "1.4rem",
                    lineHeight: 1.2,
                    letterSpacing: 1,
                }}
            >
                {String(value).padStart(2, "0")}
            </Typography>
        </Box>
    );
}