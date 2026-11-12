import type { ReactNode } from 'react';
import { Box, Paper, Typography } from '@mui/material';
import InAppBrowserGuard from '@/components/exams/InAppBrowserGuard';
import { useInAppBrowser } from '@/lib/inAppBrowser';

/**
 * กรอบของหน้าสมัคร/ล็อกอินนักเรียน เปิดผ่าน Messenger หรือ LINE จะถูกบังให้เปิดในเบราว์เซอร์จริง
 * เพราะเซสชันที่ล็อกอินในแอปเหล่านั้นจะใช้ต่อในเบราว์เซอร์ไม่ได้
 */
export default function StudentAuthShell({ title, children }: { title: string; children: ReactNode }) {
    const inAppBrowser = useInAppBrowser();

    return (
        <Box
            sx={{
                background: '#f6f6f6',
                minHeight: '100vh',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                px: 2,
                py: 4,
            }}
        >
            <Paper sx={{ p: { xs: 3, sm: 4 }, maxWidth: 440, width: '100%', borderRadius: 4, boxShadow: '0 4px 10px rgba(0,0,0,0.1)' }}>
                <Box component="img" src="/logo.jpg" alt="" sx={{ width: 80, display: 'block', mx: 'auto', mb: 1.5 }} />
                <Typography variant="h5" sx={{ fontWeight: 600, textAlign: 'center' }}>
                    {title}
                </Typography>
                <Typography sx={{ mb: 3, textAlign: 'center', color: 'text.secondary' }}>สำหรับนักเรียน</Typography>
                {children}
            </Paper>

            <InAppBrowserGuard kind={inAppBrowser} />
        </Box>
    );
}

export function useBlockedByInAppBrowser() {
    return !!useInAppBrowser();
}
