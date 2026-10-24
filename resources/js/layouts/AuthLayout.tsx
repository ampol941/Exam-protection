import { Box } from "@mui/material";
import Navbar from '@/components/Navbar';
import { usePage } from '@inertiajs/react';
import { useEffect } from 'react';
import { enqueueSnackbar } from 'notistack';

export default function AuthLayout({ children, mode=2 }) {
    const { flash } = usePage().props;
    useEffect(() => {
        if (flash.success) {
            enqueueSnackbar(flash.success, { variant: "success" });
        }
    }, [flash]);
    if(mode == 1){

        return (
            <Box>
                <Navbar />
                <Box sx={{ mx: {xs: 'auto', md: 10}, mt: 4, p: 2 }}>
                    {children}
                </Box>

            </Box>
        );
    }else if(mode == 2){

        return (
            <Box>
                <Navbar />
                <Box sx={{ mx: 'auto', mt: 4, p: 2, maxWidth: 800 }}>
                    {children}
                </Box>

            </Box>
        );
    }
}
