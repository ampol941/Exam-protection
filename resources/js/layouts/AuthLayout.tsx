import { Box } from "@mui/material";
import Navbar from "@/components/Navbar";
import { usePage } from "@inertiajs/react";
import { useEffect } from "react";
import { enqueueSnackbar } from "notistack";

export default function AuthLayout({ children, mode = 2 }: any) {
    const { flash } = usePage().props as any;

    useEffect(() => {
        if (flash?.success) {
            enqueueSnackbar(flash.success, { variant: "success" });
        }
        if (flash?.error) {
            enqueueSnackbar(flash.error, { variant: "error" });
        }
    }, [flash]);

    if (mode === 1) {
        return (
            <Box>
                <Navbar />
                <Box sx={{ mx: { xs: "auto", md: 10 }, mt: 4, p: 2 }}>
                    {children}
                </Box>
            </Box>
        );
    }

    return (
        <Box>
            <Navbar />
            <Box sx={{ mx: "auto", mt: 4, p: 2, maxWidth: 800 }}>
                {children}
            </Box>
        </Box>
    );
}
