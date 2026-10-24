import { useState, forwardRef } from 'react';
import {
    Dialog,
    DialogTitle,
    DialogContent,
    DialogActions,
    Button,
    RadioGroup,
    FormControlLabel,
    Radio,
    FormControl,
    FormLabel,
    Typography,
    Box,
    Divider,
    Alert,
    Slide,
} from '@mui/material';
import {
    TableChart,
    ViewList,
    PendingActions,
    GridOn,
    Download,
} from '@mui/icons-material';

const SlideTransition = forwardRef(function Transition(props, ref) {
    return <Slide direction="up" ref={ref} {...props} />;
});

interface ExportDialogProps {
    open: boolean;
    onClose: () => void;
    examId: number;
}

type ExportType = 'summary' | 'all-answers' | 'pending' | 'matrix';

const exportOptions: {
    value: ExportType;
    label: string;
    description: string;
    icon: React.ReactNode;
}[] = [
        {
            value: 'summary',
            label: 'สรุปคะแนน (1 แถว = 1 คน)',
            description: 'แสดงข้อมูลผู้เข้าสอบ คะแนนรวม จำนวนถูก/ผิด และสถานะ',
            icon: <TableChart color="primary" />,
        },
        {
            value: 'all-answers',
            label: 'คำตอบทั้งหมด (1 แถว = 1 คำตอบ)',
            description: 'แสดงคำตอบของนักเรียนทุกข้อ พร้อมเฉลยและสถานะการตรวจ',
            icon: <ViewList color="info" />,
        },
        {
            value: 'pending',
            label: 'เฉพาะข้อเขียนที่รอตรวจ',
            description: 'แสดงเฉพาะคำตอบอัตนัยที่ยังไม่ได้รับคะแนน (ตอบไม่ตรงเฉลย)',
            icon: <PendingActions color="warning" />,
        },
        // {
        //     value: 'matrix',
        //     label: 'ตารางคำตอบ (1 แถว = 1 คน, คำตอบเป็นคอลัมน์)',
        //     description: 'แสดงคำตอบทุกข้อของแต่ละคนในแถวเดียว เหมาะสำหรับเปรียบเทียบ',
        //     icon: <GridOn color="secondary" />,
        // },
    ];

export default function ExportDialog({ open, onClose, examId }: ExportDialogProps) {
    const [exportType, setExportType] = useState<ExportType>('summary');

    const handleExport = () => {
        const urls: Record<ExportType, string> = {
            'summary': `/exams/${examId}/export/summary`,
            'all-answers': `/exams/${examId}/export/all-answers`,
            'pending': `/exams/${examId}/export/pending`,
            'matrix': `/exams/${examId}/export/matrix`,
        };

        window.location.href = urls[exportType];
        onClose();
    };

    return (
        <Dialog open={open} onClose={onClose}
            fullWidth
            maxWidth="sm"
            TransitionComponent={SlideTransition}
            PaperProps={{
                sx: {
                    borderRadius: { xs: 0, sm: 3 },
                    m: { xs: 0, sm: 2 },
                    position: { xs: 'fixed', sm: 'relative' },
                    bottom: { xs: 0, sm: 'auto' },
                    maxHeight: { xs: '80vh', sm: 'calc(100% - 64px)' },
                    width: { xs: '100%', sm: 'auto' },
                },
            }}
        >
            <DialogTitle sx={{ pb: 1 }}>
                <Box display="flex" alignItems="center" gap={1}>
                    <Download />
                    <Typography variant="h6">ส่งออกข้อมูลการสอบ</Typography>
                </Box>
            </DialogTitle>

            <Divider />

            <DialogContent>
                <Alert severity="info" sx={{ mb: 2 }}>
                    เลือกรูปแบบการส่งออกที่เหมาะกับการใช้งานของคุณ
                </Alert>

                <FormControl component="fieldset" fullWidth>
                    <FormLabel component="legend" sx={{ mb: 1 }}>
                        รูปแบบการส่งออก
                    </FormLabel>

                    <RadioGroup
                        value={exportType}
                        onChange={(e) => setExportType(e.target.value as ExportType)}
                    >
                        {exportOptions.map((option) => (
                            <Box
                                key={option.value}
                                sx={{
                                    border: '1px solid',
                                    borderColor: exportType === option.value
                                        ? 'primary.main'
                                        : 'divider',
                                    borderRadius: 2,
                                    p: 2,
                                    mb: 1,
                                    cursor: 'pointer',
                                    bgcolor: exportType === option.value
                                        ? 'primary.50'
                                        : 'transparent',
                                    transition: 'all 0.2s',
                                    '&:hover': {
                                        borderColor: 'primary.main',
                                        bgcolor: 'action.hover',
                                    },
                                }}
                                onClick={() => setExportType(option.value)}
                            >
                                <FormControlLabel
                                    value={option.value}
                                    control={<Radio />}
                                    label={
                                        <Box display="flex" alignItems="center" gap={1}>
                                            {option.icon}
                                            <Box>
                                                <Typography fontWeight={600}>
                                                    {option.label}
                                                </Typography>
                                                <Typography
                                                    variant="body2"
                                                    color="text.secondary"
                                                >
                                                    {option.description}
                                                </Typography>
                                            </Box>
                                        </Box>
                                    }
                                    sx={{ m: 0, width: '100%' }}
                                />
                            </Box>
                        ))}
                    </RadioGroup>
                </FormControl>
            </DialogContent>

            <DialogActions sx={{ p: 2, pt: 0 }}>
                <Button onClick={onClose} color="inherit">
                    ยกเลิก
                </Button>
                <Button
                    variant="contained"
                    onClick={handleExport}
                    startIcon={<Download />}
                >
                    ดาวน์โหลด Excel
                </Button>
            </DialogActions>
        </Dialog>
    );
}
