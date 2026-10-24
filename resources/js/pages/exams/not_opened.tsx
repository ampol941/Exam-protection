import { Box, Paper, Typography } from '@mui/material';
import ErrorOutlineIcon from '@mui/icons-material/ErrorOutline';

export default function NotOpened() {
    return (
        <Box
            sx={{
                background: '#f5f5f5',
                minHeight: '100vh',
                display: 'flex',
                justifyContent: 'center',
                alignItems: 'flex-start',
                pt: 10,
                pb: 10,
            }}
        >

            <Paper
                elevation={3}
                sx={{
                    width: '100%',
                    maxWidth: 600,
                    p: 4,
                    borderRadius: 3,
                    position: 'relative',
                    overflow: 'hidden',
                }}
            >
                {/* Top Accent Bar */}
                <Box
                    sx={{
                        height: 8,
                        width: '100%',
                        position: 'absolute',
                        top: 0,
                        left: 0,
                        background: 'linear-gradient(90deg, #673ab7, #3f51b5)',
                    }}
                />

                {/* Icon */}
                <Box sx={{ display: 'flex', justifyContent: 'center', mb: 2, mt: 1 }}>
                    <ErrorOutlineIcon sx={{ fontSize: 48, color: '#d32f2f' }} />
                </Box>

                {/* Header */}
                <Typography
                    align="center"
                    sx={{
                        fontSize: '1.8rem',
                        fontWeight: 600,
                        mb: 1,
                        color: '#333',
                    }}
                >
                    ไม่สามารถเข้าถึงแบบฟอร์มได้
                </Typography>

                <Typography
                    align="center"
                    sx={{
                        color: '#5f6368',
                        fontSize: '1rem',
                        lineHeight: 1.7,
                    }}
                >
                    แบบฟอร์มนี้ยังไม่เปิดให้ตอบในขณะนี้
                    โปรดกลับมาตรวจสอบใหม่อีกครั้งภายหลัง
                </Typography>
            </Paper>
        </Box>
    );
}
