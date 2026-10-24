import { useEffect, useState } from "react";
import { router } from "@inertiajs/react";

export default function useFormList(initialForms) {
    const [search, setSearch] = useState(initialForms?.query?.search ?? "");
    const [debounceSearch, setDebounceSearch] = useState(search);
    const [loading, setLoading] = useState(false);


    useEffect(() => {
        const timer = setTimeout(() => setDebounceSearch(search), 500);
        return () => clearTimeout(timer);
    }, [search]);


    useEffect(() => {
        router.get(
            "",
            { search: debounceSearch, page: 1 },
            { preserveState: true, preserveScroll: true, replace: true }
        );
    }, [debounceSearch]);


    useEffect(() => {
        const start = router.on("start", () => setLoading(true));
        const finish = router.on("finish", () => setLoading(false));
        return () => { start(); finish(); };
    }, []);

    const handlePageChange = (e, page) => {
        router.get(
            "",
            { search: debounceSearch, page },
            { preserveState: true, preserveScroll: true }
        );
    };

    return {
        search,
        setSearch,
        debounceSearch,
        loading,
        handlePageChange,
    };
}
