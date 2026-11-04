import { useState } from 'react';
import { Alert, Box, Button, Chip, Paper, Stack, Typography } from '@mui/material';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';

export type ExamReviewItem = {
    order: number;
    text: string;
    description?: string | null;
    image_url?: string | null;
    type: 'choice' | 'answer';
    point: number;
    choices?: { id: string; text: string; selected: boolean }[];
    student_answer?: string | null;
};

type Props = {
    items: ExamReviewItem[];
    /** พื้นหลังลายน้ำชื่อ-รหัสนักเรียน */
    watermark?: string;
    choiceLabels: string[];
};

function isAnswered(item: ExamReviewItem) {
    return item.type === 'choice' ? !!item.choices?.some((c) => c.selected) : !!item.student_answer;
}

/**
 * ย้อนดูข้อสอบและคำตอบของตัวเองหลังส่ง อ่านอย่างเดียว ไม่มีเฉลย
 * แสดงทีละข้อเหมือนตอนสอบ เพื่อไม่ให้แคปทีเดียวได้ทั้งชุดขณะที่คนอื่นอาจยังสอบอยู่
 */
export default function ExamReview({ items, watermark, choiceLabels }: Props) {
    const [index, setIndex] = useState(0);
    const item = items[index];

    if (!item) {
        return <Alert severity="info">ไม่พบข้อสอบ</Alert>;
    }

    return (
        <Box
            onContextMenu={(e) => e.preventDefault()}
            sx={{
                width: '100%',
                maxWidth: 760,
                mt: 3,
                userSelect: 'none',
                WebkitUserSelect: 'none',
                '@media print': { display: 'none' },
            }}
        >
            <Typography variant="h6" fontWeight={700}>
                ข้อสอบและคำตอบของคุณ
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                ดูได้อย่างเดียว แก้คำตอบไม่ได้ และยังไม่แสดงว่าข้อไหนถูกหรือผิด
            </Typography>

            <Stack direction="row" flexWrap="wrap" useFlexGap spacing={0.75} sx={{ mb: 2 }}>
                {items.map((entry, i) => (
                    <Button
                        key={entry.order}
                        size="small"
                        onClick={() => setIndex(i)}
                        aria-label={`ข้อ ${entry.order}`}
                        aria-current={i === index ? 'true' : undefined}
                        variant={i === index ? 'contained' : 'outlined'}
                        color={isAnswered(entry) ? 'success' : 'inherit'}
                        sx={{ minWidth: 40, px: 0 }}
                    >
                        {entry.order}
                    </Button>
                ))}
            </Stack>

            <Paper
                elevation={0}
                sx={{
                    p: 2.5,
                    borderRadius: 2,
                    border: '1px solid #E8EBF0',
                    backgroundImage: watermark || 'none',
                }}
            >
                <Stack direction="row" justifyContent="space-between" alignItems="flex-start" spacing={1} sx={{ mb: 1 }}>
                    <Typography fontWeight={600}>
                        {item.order}. {item.text}
                    </Typography>
                    <Typography variant="caption" color="text.secondary" sx={{ flexShrink: 0 }}>
                        {Number(item.point)} คะแนน
                    </Typography>
                </Stack>

                {item.description && (
                    <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                        {item.description}
                    </Typography>
                )}

                {item.image_url && (
                    <Box
                        component="img"
                        src={item.image_url}
                        alt=""
                        draggable={false}
                        sx={{ maxWidth: '100%', maxHeight: 280, borderRadius: 1, mb: 1, pointerEvents: 'none' }}
                    />
                )}

                {item.type === 'choice' && (
                    <Stack spacing={0.75}>
                        {(item.choices ?? []).map((c, i) => (
                            <Box
                                key={c.id}
                                sx={{
                                    px: 1.5,
                                    py: 1,
                                    borderRadius: 1.5,
                                    border: '1px solid',
                                    borderColor: c.selected ? 'primary.main' : 'divider',
                                    bgcolor: c.selected ? 'rgba(25,118,210,0.08)' : 'transparent',
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: 1,
                                }}
                            >
                                <Typography component="span" fontWeight={600} color="text.secondary">
                                    {choiceLabels[i] ?? i + 1}.
                                </Typography>
                                <Typography component="span" sx={{ flex: 1 }}>
                                    {c.text}
                                </Typography>
                                {c.selected && <Chip size="small" color="primary" variant="outlined" label="คำตอบของคุณ" />}
                            </Box>
                        ))}
                    </Stack>
                )}

                {item.type === 'answer' && (
                    <Box>
                        <Typography variant="caption" color="text.secondary">
                            คำตอบของคุณ
                        </Typography>
                        <Typography sx={{ whiteSpace: 'pre-wrap' }}>{item.student_answer || '-'}</Typography>
                    </Box>
                )}

                {!isAnswered(item) && (
                    <Alert severity="warning" variant="outlined" sx={{ mt: 1.5, borderRadius: 2 }}>
                        คุณไม่ได้ตอบข้อนี้
                    </Alert>
                )}
            </Paper>

            <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mt: 2 }}>
                <Button startIcon={<ChevronLeftIcon />} disabled={index === 0} onClick={() => setIndex(index - 1)}>
                    ข้อก่อนหน้า
                </Button>
                <Typography variant="body2" color="text.secondary">
                    {index + 1} / {items.length}
                </Typography>
                <Button endIcon={<ChevronRightIcon />} disabled={index === items.length - 1} onClick={() => setIndex(index + 1)}>
                    ข้อถัดไป
                </Button>
            </Stack>
        </Box>
    );
}
