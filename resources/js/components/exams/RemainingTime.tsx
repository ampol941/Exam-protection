import { useEffect, useState } from 'react';
import { Chip } from '@mui/material';
import TimerOutlinedIcon from '@mui/icons-material/TimerOutlined';

type Props = {
    deadline?: string | null;
    status?: string;
    extraMinutes?: number;
    /** ms ที่นาฬิกา server เดินนำเครื่องนี้ */
    clockOffset?: number;
};

function format(ms: number) {
    const total = Math.max(0, Math.floor(ms / 1000));
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    const mm = String(m).padStart(2, '0');
    const ss = String(s).padStart(2, '0');
    return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

/**
 * เวลาที่เหลือของผู้เข้าสอบ (นับถอยหลังเองทุกวินาที แยก re-render จากตาราง)
 */
export default function RemainingTime({ deadline, status, extraMinutes = 0, clockOffset = 0 }: Props) {
    const [now, setNow] = useState(() => Date.now());
    const active = !!deadline && (status === 'started' || status === 'paused');

    useEffect(() => {
        if (!active) return;
        const id = setInterval(() => setNow(Date.now()), 1000);
        return () => clearInterval(id);
    }, [active]);

    if (!active) {
        return <span style={{ color: 'var(--mui-palette-text-secondary, #888)' }}>-</span>;
    }

    const left = Date.parse(deadline as string) - (now + clockOffset);
    const color = left <= 0 ? 'default' : left <= 5 * 60 * 1000 ? 'error' : left <= 15 * 60 * 1000 ? 'warning' : 'success';
    const label = left <= 0 ? 'หมดเวลา' : format(left);

    return (
        <Chip
            size="small"
            variant="outlined"
            color={color}
            icon={<TimerOutlinedIcon />}
            label={extraMinutes > 0 ? `${label} (+${extraMinutes})` : label}
            sx={{ fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}
        />
    );
}
