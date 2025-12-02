<!DOCTYPE html>
<html lang="th">
<head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>ไม่พบหน้าเว็บ</title>

    {{-- Tailwind CSS (ถ้าโครงการคุณมีอยู่แล้วให้ลบอันนี้ออก) --}}
    <script src="https://cdn.tailwindcss.com"></script>

</head>
<body class="min-h-screen flex items-center justify-center px-4">

<div class="text-center max-w-md">

    <!-- ภาพมินิมอล SVG -->
   <img
    src="/error_404.jpg"
   />

    <h1 class="text-4xl font-bold text-gray-800 mb-3">
        404 - ไม่พบหน้านี้
    </h1>

    <p class="text-gray-600 mb-8 leading-relaxed">
        ขออภัย เราไม่พบหน้าที่คุณกำลังค้นหา<br>
        หน้านี้อาจถูกลบ ย้ายไปแล้ว หรือ URL อาจไม่ถูกต้อง
    </p>

    <div class="flex flex-col space-y-3">
        <a href="{{ url()->previous() }}"
           class="px-4 py-3 rounded-lg bg-indigo-600 text-white hover:bg-indigo-700 transition text-center">
            กลับหน้าก่อนหน้า
        </a>

        <a href="{{ url('/') }}"
           class="px-4 py-3 rounded-lg bg-gray-300 text-gray-800 hover:bg-gray-400 transition text-center">
            กลับหน้าแรก
        </a>
    </div>
</div>

</body>
</html>
