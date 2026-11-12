import type { ReactNode } from 'react';
import { Box, Paper, Stack, Typography, alpha, useTheme } from '@mui/material';

/**
 * หัวหน้าแบบเดียวกับหน้ารายการแบบทดสอบ ใช้ในหน้ารายวิชาทั้งของครูและนักเรียน
 */
export default function PageHeader({ title, subtitle, overline, actions }: { title: ReactNode; subtitle?: ReactNode; overline?: ReactNode; actions?: ReactNode }) {
    const theme = useTheme();

    return (
        <Paper
            elevation={0}
            sx={{
                p: { xs: 2, md: 3 },
                mb: 3,
                borderRadius: 3,
                background: `linear-gradient(135deg, ${alpha(theme.palette.primary.main, 0.08)} 0%, ${alpha(theme.palette.primary.light, 0.04)} 100%)`,
                border: `1px solid ${alpha(theme.palette.primary.main, 0.12)}`,
                borderTop: `4px solid ${theme.palette.primary.main}`,
            }}
        >
            <Stack direction={{ xs: 'column', md: 'row' }} justifyContent="space-between" alignItems={{ xs: 'stretch', md: 'center' }} spacing={2}>
                <Box sx={{ minWidth: 0 }}>
                    {overline && (
                        <Typography variant="body2" color="primary" fontWeight={600} sx={{ mb: 0.25 }}>
                            {overline}
                        </Typography>
                    )}
                    <Typography variant="h5" sx={{ fontWeight: 700, fontSize: { xs: '1.25rem', md: '1.5rem' }, overflowWrap: 'anywhere' }}>
                        {title}
                    </Typography>
                    {subtitle && (
                        <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, fontSize: { xs: '0.875rem', md: '1rem' } }}>
                            {subtitle}
                        </Typography>
                    )}
                </Box>
                {actions && (
                    <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap sx={{ flexShrink: 0 }}>
                        {actions}
                    </Stack>
                )}
            </Stack>
        </Paper>
    );
}
