import { Box, FormControlLabel, Stack, Switch, Typography } from '@mui/material';
import ShuffleIcon from '@mui/icons-material/Shuffle';

type Props = {
    shuffleQuestions: boolean;
    shuffleChoices: boolean;
    onChange: (key: 'shuffle_questions' | 'shuffle_choices', value: boolean) => void;
};

/**
 * สวิตช์ตั้งค่าการสลับลำดับข้อ / ตัวเลือก แยกตามผู้เข้าสอบ (กันการลอกจากคนที่นั่งข้างกัน)
 */
export default function ShuffleSettings({ shuffleQuestions, shuffleChoices, onChange }: Props) {
    return (
        <Box
            sx={{
                mt: 3,
                p: 2,
                borderRadius: 2,
                border: (theme) => `1px solid ${theme.palette.divider}`,
            }}
        >
            <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1 }}>
                <ShuffleIcon fontSize="small" color="primary" />
                <Typography variant="subtitle2" fontWeight={600}>
                    ป้องกันการลอกข้อสอบ
                </Typography>
            </Stack>

            <Stack spacing={0.5}>
                <FormControlLabel
                    control={
                        <Switch
                            checked={shuffleQuestions}
                            onChange={(e) => onChange('shuffle_questions', e.target.checked)}
                        />
                    }
                    label={
                        <Box>
                            <Typography variant="body2">สลับลำดับข้อ</Typography>
                            <Typography variant="caption" color="text.secondary">
                                ผู้เข้าสอบแต่ละคนจะได้ลำดับข้อไม่เหมือนกัน
                            </Typography>
                        </Box>
                    }
                    sx={{ alignItems: 'flex-start', '& .MuiSwitch-root': { mt: -0.5 } }}
                />
                <FormControlLabel
                    control={
                        <Switch
                            checked={shuffleChoices}
                            onChange={(e) => onChange('shuffle_choices', e.target.checked)}
                        />
                    }
                    label={
                        <Box>
                            <Typography variant="body2">สลับลำดับตัวเลือก</Typography>
                            <Typography variant="caption" color="text.secondary">
                                ตัวเลือกอย่าง "ถูกทุกข้อ" จะอยู่ท้ายสุดเสมอ และข้อที่อ้างถึงตัวเลือกอื่น (เช่น "ก และ ข") จะไม่ถูกสลับ
                            </Typography>
                        </Box>
                    }
                    sx={{ alignItems: 'flex-start', '& .MuiSwitch-root': { mt: -0.5 } }}
                />
            </Stack>
        </Box>
    );
}
