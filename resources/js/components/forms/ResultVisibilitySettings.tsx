import { Alert, Box, FormControlLabel, Stack, Switch, Typography } from '@mui/material';
import VisibilityOutlinedIcon from '@mui/icons-material/VisibilityOutlined';

type Props = {
    showScoreImmediately: boolean;
    allowAnswerReview: boolean;
    allowExamReview: boolean;
    onChange: (key: 'show_score_immediately' | 'allow_answer_review' | 'allow_exam_review', value: boolean) => void;
};

/**
 * ตั้งค่าการแสดงคะแนนและเฉลยให้นักเรียน
 * เฉลยจะแสดงหลังครูกด "เผยแพร่ผลสอบ" ในหน้าคุมสอบเท่านั้น (กันคนสอบเสร็จก่อนแคปเฉลยไปให้เพื่อน)
 */
export default function ResultVisibilitySettings({ showScoreImmediately, allowAnswerReview, allowExamReview, onChange }: Props) {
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
                <VisibilityOutlinedIcon fontSize="small" color="primary" />
                <Typography variant="subtitle2" fontWeight={600}>
                    การแสดงผลสอบและเฉลย
                </Typography>
            </Stack>

            <Stack spacing={0.5}>
                <FormControlLabel
                    control={
                        <Switch
                            checked={showScoreImmediately}
                            onChange={(e) => onChange('show_score_immediately', e.target.checked)}
                        />
                    }
                    label={
                        <Box>
                            <Typography variant="body2">แสดงคะแนนให้นักเรียนทันทีหลังส่ง</Typography>
                            <Typography variant="caption" color="text.secondary">
                                ถ้าปิด นักเรียนจะเห็นคะแนนหลังจากอาจารย์กด "เผยแพร่ผลสอบ" ในหน้าคุมสอบ
                            </Typography>
                        </Box>
                    }
                    sx={{ alignItems: 'flex-start', '& .MuiSwitch-root': { mt: -0.5 } }}
                />
                <FormControlLabel
                    control={
                        <Switch
                            checked={allowExamReview}
                            onChange={(e) => onChange('allow_exam_review', e.target.checked)}
                        />
                    }
                    label={
                        <Box>
                            <Typography variant="body2">ให้นักเรียนย้อนดูข้อสอบและคำตอบของตัวเองหลังส่ง</Typography>
                            <Typography variant="caption" color="text.secondary">
                                ดูได้ทันที ไม่แสดงเฉลยและไม่บอกว่าข้อไหนถูกผิด แต่คนที่ส่งก่อนอาจส่งต่อคำถามให้คนที่ยังสอบอยู่ได้
                            </Typography>
                        </Box>
                    }
                    sx={{ alignItems: 'flex-start', '& .MuiSwitch-root': { mt: -0.5 } }}
                />
                <FormControlLabel
                    control={
                        <Switch
                            checked={allowAnswerReview}
                            onChange={(e) => onChange('allow_answer_review', e.target.checked)}
                        />
                    }
                    label={
                        <Box>
                            <Typography variant="body2">ให้นักเรียนดูเฉลยและข้อที่ตอบผิด</Typography>
                            <Typography variant="caption" color="text.secondary">
                                เฉลยจะแสดงหลังอาจารย์กด "เผยแพร่ผลสอบ" เท่านั้น ตอนกดเผยแพร่ระบบจะติ๊กแสดงเฉลยไว้ให้ และเอาออกได้
                            </Typography>
                        </Box>
                    }
                    sx={{ alignItems: 'flex-start', '& .MuiSwitch-root': { mt: -0.5 } }}
                />
            </Stack>

            {allowAnswerReview && (
                <Alert severity="info" variant="outlined" sx={{ mt: 1.5, borderRadius: 2 }}>
                    กันการแคปเฉลยส่งต่อ: กดเผยแพร่ได้เมื่อไม่มีใครกำลังสอบอยู่ และหลังเผยแพร่ระบบจะไม่รับผู้เข้าสอบใหม่
                    หน้าเฉลยมีลายน้ำชื่อ-รหัสนักเรียนกำกับ
                </Alert>
            )}
        </Box>
    );
}
