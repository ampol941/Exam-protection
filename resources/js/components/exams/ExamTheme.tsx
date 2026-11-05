import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import { GlobalStyles, ToggleButton, ToggleButtonGroup, useMediaQuery } from '@mui/material';
import { createTheme, ThemeProvider, useTheme } from '@mui/material/styles';
import DarkModeOutlinedIcon from '@mui/icons-material/DarkModeOutlined';
import LightModeOutlinedIcon from '@mui/icons-material/LightModeOutlined';
import SettingsBrightnessOutlinedIcon from '@mui/icons-material/SettingsBrightnessOutlined';

type ExamThemeMode = 'light' | 'system' | 'dark';

const STORAGE_KEY = 'eyeguard:exam-theme';

const ExamThemeContext = createContext<{ mode: ExamThemeMode; setMode: (mode: ExamThemeMode) => void }>({
    mode: 'system',
    setMode: () => {},
});

function readSavedMode(): ExamThemeMode {
    try {
        const saved = localStorage.getItem(STORAGE_KEY);
        return saved === 'light' || saved === 'dark' || saved === 'system' ? saved : 'light';
    } catch {
        return 'light';
    }
}

/**
 * ธีมเฉพาะหน้าทำข้อสอบ จำค่าไว้ในเครื่องของนักเรียน ค่าเริ่มต้นคือสีขาวปกติ
 */
export function ExamThemeProvider({ children }: { children: ReactNode }) {
    const outerTheme = useTheme();
    const prefersDark = useMediaQuery('(prefers-color-scheme: dark)', { noSsr: true });
    const [mode, setModeState] = useState<ExamThemeMode>(readSavedMode);

    const setMode = (next: ExamThemeMode) => {
        setModeState(next);
        try {
            localStorage.setItem(STORAGE_KEY, next);
        } catch {
            // เก็บค่าไม่ได้ (เช่น private mode): ยังใช้ธีมที่เลือกได้จนกว่าจะรีเฟรช
        }
    };

    const resolved = mode === 'system' ? (prefersDark ? 'dark' : 'light') : mode;

    const theme = useMemo(
        () =>
            createTheme({
                typography: { fontFamily: outerTheme.typography.fontFamily },
                palette: {
                    mode: resolved,
                    background: resolved === 'dark'
                        ? { default: '#121212', paper: '#1e1e1e' }
                        : { default: '#f8f9fa', paper: '#ffffff' },
                    // สีเริ่มต้นของ MUI ในโหมดสว่างจางเกินไปสำหรับข้อความขนาดเล็ก
                    ...(resolved === 'light' && {
                        primary: { main: '#1565c0' },
                        warning: { main: '#b45309' },
                    }),
                },
            }),
        [resolved, outerTheme.typography.fontFamily]
    );

    const value = useMemo(() => ({ mode, setMode }), [mode]);

    return (
        <ExamThemeContext.Provider value={value}>
            <ThemeProvider theme={theme}>
                <GlobalStyles
                    styles={{
                        html: { colorScheme: resolved },
                        body: { backgroundColor: theme.palette.background.default },
                    }}
                />
                {children}
            </ThemeProvider>
        </ExamThemeContext.Provider>
    );
}

export function ExamThemeToggle() {
    const { mode, setMode } = useContext(ExamThemeContext);

    return (
        <ToggleButtonGroup
            exclusive
            size="small"
            color="primary"
            value={mode}
            aria-label="ธีมหน้าสอบ"
            onChange={(_, next: ExamThemeMode | null) => {
                if (next) setMode(next);
            }}
            sx={{
                bgcolor: 'background.paper',
                '& .MuiToggleButton-root': { gap: 0.5, px: 1.25, py: 0.5 },
                // จอแคบ: ซ่อนไอคอน เพื่อไม่ให้ปุ่มกว้างจนชนนาฬิกาที่ลอยมุมขวาบน
                '& .MuiSvgIcon-root': { display: { xs: 'none', sm: 'block' } },
            }}
        >
            <ToggleButton value="light">
                <LightModeOutlinedIcon fontSize="small" />
                สว่าง
            </ToggleButton>
            <ToggleButton value="system">
                <SettingsBrightnessOutlinedIcon fontSize="small" />
                ระบบ
            </ToggleButton>
            <ToggleButton value="dark">
                <DarkModeOutlinedIcon fontSize="small" />
                มืด
            </ToggleButton>
        </ToggleButtonGroup>
    );
}
