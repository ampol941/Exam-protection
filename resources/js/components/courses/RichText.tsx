import { Fragment } from 'react';
import { Link as MuiLink, Typography } from '@mui/material';

const URL_PATTERN = /(https?:\/\/[^\s<>"']+)/g;

/**
 * แสดงคำอธิบายรายวิชาเป็นข้อความธรรมดา (React escape ให้ จึงไม่มี HTML ของผู้ใช้หลุดเข้าหน้า)
 * ลิงก์ http(s) กดได้ เปิดแท็บใหม่
 */
export default function RichText({ text }: { text: string }) {
    const parts = text.split(URL_PATTERN);

    return (
        <Typography component="div" sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', lineHeight: 1.8 }}>
            {parts.map((part, i) =>
                i % 2 === 1 ? (
                    <MuiLink key={i} href={part} target="_blank" rel="noopener noreferrer">
                        {part}
                    </MuiLink>
                ) : (
                    <Fragment key={i}>{part}</Fragment>
                ),
            )}
        </Typography>
    );
}
