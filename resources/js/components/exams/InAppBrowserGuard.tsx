import { useState } from 'react';
import {
    Alert,
    Box,
    Button,
    Dialog,
    DialogContent,
    Divider,
    Stack,
    TextField,
    Typography,
} from '@mui/material';
import OpenInBrowserIcon from '@mui/icons-material/OpenInBrowser';
import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import CheckIcon from '@mui/icons-material/Check';
import GppMaybeIcon from '@mui/icons-material/GppMaybe';

import { chromeIntentUrl, cleanShareUrl, copyText, isAndroid, isIOS, type InAppBrowserKind } from '@/lib/inAppBrowser';

type Props = {
    kind: InAppBrowserKind;
};

const APP_NAMES: Record<Exclude<InAppBrowserKind, null>, string> = {
    messenger: 'Messenger / Facebook',
    line: 'LINE',
};

/**
 * Modal บล็อกการใช้งานเมื่อเปิดผ่าน In-App Browser (ปิดเองไม่ได้)
 * ให้นักเรียนเปิดลิงก์เดิมใน Chrome / Safari ก่อนลงทะเบียนหรือเริ่มทำข้อสอบ
 */
export default function InAppBrowserGuard({ kind }: Props) {
    const [copied, setCopied] = useState<boolean | null>(null);

    if (!kind) return null;

    const href = typeof window !== 'undefined' ? window.location.href : '';
    const shareUrl = href ? cleanShareUrl(href) : '';
    const android = isAndroid();
    const ios = isIOS();
    const appName = APP_NAMES[kind];

    const openInMainBrowser = () => {
        if (android) {
            window.location.href = chromeIntentUrl(href);
            return;
        }
        // iOS ไม่มีวิธีบังคับเปิด Safari จากเว็บ: LINE รองรับ openExternalBrowser=1, ที่เหลือให้ใช้เมนู
        const url = new URL(href);
        url.searchParams.set('openExternalBrowser', '1');
        window.location.href = url.toString();
    };

    const handleCopy = async () => {
        setCopied(await copyText(shareUrl));
    };

    const menuSteps =
        kind === 'line'
            ? ['แตะปุ่ม ⋮ หรือ ... มุมขวาบน', `เลือก "เปิดในเบราว์เซอร์อื่น" / "Open in ${ios ? 'Safari' : 'Chrome'}"`]
            : ['แตะปุ่ม ... (สามจุด) มุมขวาบน', `เลือก "เปิดในเบราว์เซอร์ภายนอก" / "Open in ${ios ? 'Safari' : 'Chrome'}"`];

    return (
        <Dialog open fullWidth maxWidth="xs" disableEscapeKeyDown PaperProps={{ sx: { borderRadius: 3 } }}>
            <DialogContent sx={{ p: 3 }}>
                <Stack alignItems="center" spacing={1.5} sx={{ textAlign: 'center', mb: 2 }}>
                    <GppMaybeIcon sx={{ fontSize: 56, color: 'warning.main' }} />
                    <Typography variant="h6" fontWeight={700}>
                        กรุณาเปิดด้วยเบราว์เซอร์หลัก
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                        ตรวจพบว่าคุณเปิดลิงก์นี้ผ่านเบราว์เซอร์ของ <b>{appName}</b>
                    </Typography>
                </Stack>

                <Alert severity="error" variant="outlined" sx={{ mb: 2, borderRadius: 2 }}>
                    เพื่อป้องกันปัญหาการตรวจจับความปลอดภัยผิดพลาด ไม่อนุญาตให้ทำข้อสอบผ่านเบราว์เซอร์ของ Messenger หรือ LINE
                </Alert>

                <Button
                    fullWidth
                    size="large"
                    variant="contained"
                    startIcon={<OpenInBrowserIcon />}
                    onClick={openInMainBrowser}
                    sx={{ borderRadius: 2, py: 1.4, fontWeight: 700, mb: 1.5 }}
                >
                    เปิดด้วยเบราว์เซอร์หลัก (Chrome / Safari)
                </Button>

                <Divider sx={{ my: 2 }}>
                    <Typography variant="caption" color="text.secondary">
                        ถ้าปุ่มด้านบนไม่ทำงาน
                    </Typography>
                </Divider>

                <Box component="ol" sx={{ pl: 2.5, mt: 0, mb: 2, '& li': { mb: 0.5 } }}>
                    {menuSteps.map((step) => (
                        <li key={step}>
                            <Typography variant="body2">{step}</Typography>
                        </li>
                    ))}
                </Box>

                <Typography variant="body2" sx={{ mb: 1 }}>
                    หรือคัดลอกลิงก์ไปวางในแอป {ios ? 'Safari' : 'Chrome'} ด้วยตนเอง:
                </Typography>
                <Stack direction="row" spacing={1}>
                    <TextField
                        size="small"
                        fullWidth
                        value={shareUrl}
                        InputProps={{ readOnly: true }}
                        onFocus={(e) => e.target.select()}
                    />
                    <Button
                        variant="outlined"
                        color={copied ? 'success' : 'primary'}
                        onClick={handleCopy}
                        startIcon={copied ? <CheckIcon /> : <ContentCopyIcon />}
                        sx={{ whiteSpace: 'nowrap', borderRadius: 2 }}
                    >
                        {copied ? 'คัดลอกแล้ว' : 'คัดลอก'}
                    </Button>
                </Stack>
                {copied === false && (
                    <Typography variant="caption" color="error" sx={{ display: 'block', mt: 0.5 }}>
                        คัดลอกอัตโนมัติไม่ได้ กรุณากดค้างที่ลิงก์เพื่อคัดลอกเอง
                    </Typography>
                )}

                <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 2, textAlign: 'center' }}>
                    ปุ่มลงทะเบียนและเริ่มทำข้อสอบจะใช้งานได้เมื่อเปิดผ่านเบราว์เซอร์หลักเท่านั้น
                </Typography>
            </DialogContent>
        </Dialog>
    );
}
