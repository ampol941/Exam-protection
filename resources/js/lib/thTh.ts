import type { MRT_Localization } from 'material-react-table';

export const MRT_Localization_TH: MRT_Localization = {
    language: 'th',

    // Actions / Buttons
    actions: 'การกระทำ',
    cancel: 'ยกเลิก',
    clear: 'ล้างค่า',
    clearSort: 'ล้างการเรียงลำดับ',
    clearFilter: 'ล้างตัวกรอง',
    clearSearch: 'ล้างการค้นหา',
    close: 'ปิด',
    delete: 'ลบ',
    edit: 'แก้ไข',
    save: 'บันทึก',
    confirm: 'ยืนยัน',

    // Toolbars / Filters
    changeFilterMode: 'เปลี่ยนโหมดการกรอง',
    changeSearchMode: 'เปลี่ยนโหมดค้นหา',
    filter: 'ตัวกรอง',
    filters: 'ตัวกรอง',
    and: 'และ',
    or: 'หรือ',
    addFilter: 'เพิ่มตัวกรอง',
    removeFilter: 'ลบตัวกรอง',
    applyFilters: 'ใช้ตัวกรอง',
    showFilters: 'แสดงตัวกรอง',
    hideFilters: 'ซ่อนตัวกรอง',

    // Search
    search: 'ค้นหา',
    searchPlaceholder: 'ค้นหา…',

    // Sorting
    sortByColumnAsc: 'เรียงจากน้อยไปมาก',
    sortByColumnDesc: 'เรียงจากมากไปน้อย',
    unsortByColumn: 'ยกเลิกการเรียง',

    // Pagination
    rowsPerPage: 'แถวต่อหน้า',
    pageOfPages: (page, totalPages) => `หน้า ${page} จาก ${totalPages}`,
    nextPage: 'หน้าถัดไป',
    previousPage: 'หน้าก่อนหน้า',
    firstPage: 'หน้าแรก',
    lastPage: 'หน้าสุดท้าย',

    // Row selection
    selectAll: 'เลือกทั้งหมด',
    unselectAll: 'ยกเลิกเลือกทั้งหมด',
    selectRow: 'เลือกแถว',
    unselectRow: 'ยกเลิกเลือกแถว',

    // Column actions
    columnActions: 'การจัดการคอลัมน์',
    hideColumn: 'ซ่อนคอลัมน์',
    showColumn: 'แสดงคอลัมน์',
    showAllColumns: 'แสดงทุกคอลัมน์',
    hideAllColumns: 'ซ่อนทุกคอลัมน์',
    resetColumnSize: 'รีเซ็ตขนาดคอลัมน์',
    resetOrder: 'รีเซ็ตลำดับคอลัมน์',

    // Column grouping / pinning
    groupByColumn: 'จัดกลุ่มตามคอลัมน์',
    ungroupByColumn: 'ยกเลิกการจัดกลุ่ม',
    pinToLeft: 'ปักหมุดด้านซ้าย',
    pinToRight: 'ปักหมุดด้านขวา',
    unpin: 'ยกเลิกปักหมุด',

    // Exporting
    export: 'ส่งออก',
    exportCSV: 'ส่งออกเป็น CSV',
    exportExcel: 'ส่งออกเป็น Excel',
    print: 'พิมพ์',

    // Editing
    editRow: 'แก้ไขแถว',
    deleteRow: 'ลบแถว',
    createRow: 'สร้างแถวใหม่',

    // Alerts / Snackbars
    copiedToClipboard: 'คัดลอกแล้ว!',
    clickToCopy: 'คลิกเพื่อคัดลอก',

    // Table empty / no data
    noRecordsToDisplay: 'ไม่มีข้อมูลที่จะแสดง',
    noResultsFound: 'ไม่พบข้อมูล',

    // Tooltips / Misc
    toggleDensePadding: 'สลับโหมดความหนาแน่น',
    showAll: 'แสดงทั้งหมด',
    hideAll: 'ซ่อนทั้งหมด',
    clearSelection: 'ล้างการเลือก',

    filterByColumn: 'ค้นหา{column}',
};
