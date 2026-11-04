import { Box, InputAdornment, Stack, TextField, Typography } from '@mui/material';
import TimerOutlinedIcon from '@mui/icons-material/TimerOutlined';

type Props = {
    value: number | string | null | undefined;
    error?: string;
    onChange: (value: number | '') => void;
};

/**
 * ตั้งเวลาทำข้อสอบ (นาที) นับจากเวลาที่ผู้เข้าสอบกดเริ่ม เมื่อหมดเวลาระบบจะบังคับส่ง
 */
export default function TimeLimitSetting({ value, error, onChange }: Props) {
    return (
        <Box
            sx={{
                mt: 3,
                p: 2,
                borderRadius: 2,
                border: (theme) => `1px solid ${theme.palette.divider}`,
            }}
        >
            <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1.5 }}>
                <TimerOutlinedIcon fontSize="small" color="primary" />
                <Typography variant="subtitle2" fontWeight={600}>
                    เวลาทำข้อสอบ
                </Typography>
            </Stack>

            <TextField
                type="number"
                size="small"
                label="เวลาสอบ"
                value={value ?? ''}
                onChange={(e) => {
                    const raw = e.target.value;
                    onChange(raw === '' ? '' : parseInt(raw, 10));
                }}
                inputProps={{ min: 1, max: 600, step: 5 }}
                InputProps={{ endAdornment: <InputAdornment position="end">นาที</InputAdornment> }}
                error={!!error}
                helperText={
                    error ||
                    'เริ่มนับเมื่อผู้เข้าสอบกดเริ่มทำข้อสอบ หมดเวลาแล้วระบบจะส่งคำตอบให้อัตโนมัติ แก้ภายหลังได้จากปุ่ม "ตั้งเวลาสอบ" ในหน้าคุมสอบ'
                }
                sx={{ maxWidth: 360 }}
                fullWidth
            />
        </Box>
    );
}
