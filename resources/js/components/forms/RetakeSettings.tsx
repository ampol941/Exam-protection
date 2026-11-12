import { Box, InputAdornment, Stack, TextField, Typography } from '@mui/material';
import ReplayIcon from '@mui/icons-material/Replay';

type Props = {
    passScore: number | string | null | undefined;
    maxRetakes: number | string | null | undefined;
    totalPoints: number;
    errors: { pass_score?: string; max_retakes?: string };
    onChange: (key: 'pass_score' | 'max_retakes', value: number | '') => void;
};

/**
 * เกณฑ์ผ่านและสอบแก้ เว้นว่างเกณฑ์ผ่าน = ไม่มีสอบแก้ (ทำงานแบบเดิม)
 */
export default function RetakeSettings({ passScore, maxRetakes, totalPoints, errors, onChange }: Props) {
    const toNumber = (raw: string) => (raw === '' ? '' : Number(raw));
    const enabled = passScore !== '' && passScore !== null && passScore !== undefined;

    return (
        <Box sx={{ mt: 3, p: 2, borderRadius: 2, border: (theme) => `1px solid ${theme.palette.divider}` }}>
            <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1.5 }}>
                <ReplayIcon fontSize="small" color="primary" />
                <Typography variant="subtitle2" fontWeight={600}>
                    เกณฑ์ผ่านและสอบแก้
                </Typography>
            </Stack>

            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
                <TextField
                    type="number"
                    size="small"
                    label="เกณฑ์ผ่าน"
                    value={passScore ?? ''}
                    onChange={(e) => onChange('pass_score', toNumber(e.target.value))}
                    inputProps={{ min: 0.5, max: totalPoints || undefined, step: 0.5 }}
                    InputProps={{ endAdornment: <InputAdornment position="end">/ {totalPoints} คะแนน</InputAdornment> }}
                    error={!!errors.pass_score}
                    helperText={errors.pass_score || 'เว้นว่างถ้าไม่มีเกณฑ์ผ่านและไม่มีสอบแก้'}
                    sx={{ maxWidth: 280 }}
                    fullWidth
                />
                <TextField
                    type="number"
                    size="small"
                    label="สอบแก้ได้"
                    value={maxRetakes ?? 1}
                    disabled={!enabled}
                    onChange={(e) => onChange('max_retakes', toNumber(e.target.value))}
                    inputProps={{ min: 1, max: 5, step: 1 }}
                    InputProps={{ endAdornment: <InputAdornment position="end">ครั้ง</InputAdornment> }}
                    error={!!errors.max_retakes}
                    helperText={errors.max_retakes || ' '}
                    sx={{ maxWidth: 200 }}
                    fullWidth
                />
            </Stack>
            {enabled && (
                <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                    คนที่ได้ต่ำกว่า {passScore} คะแนนสอบแก้ได้เมื่อคุณกด "เปิดสอบแก้" ในหน้าคุมสอบ คะแนนสอบแก้คิดได้ไม่เกิน {passScore} คะแนน
                    และถ้าสอบแก้ได้น้อยกว่ารอบแรก จะใช้คะแนนรอบแรก
                </Typography>
            )}
        </Box>
    );
}
