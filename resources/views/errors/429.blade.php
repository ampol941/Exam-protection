<!DOCTYPE html>
<html lang="th">
<head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>429 | Too Many Requests</title>

    {{-- Tailwind CSS --}}
    <script src="https://cdn.tailwindcss.com"></script>
</head>

<body class="min-h-screen flex items-center justify-center bg-gray-50 px-4">
<div class="max-w-md w-full text-center bg-white rounded-2xl shadow-lg p-8">

    <!-- icon -->
    <div class="flex justify-center mb-6">
        <div class="h-16 w-16 rounded-full bg-indigo-100 flex items-center justify-center">
            <svg xmlns="http://www.w3.org/2000/svg"
                 class="h-8 w-8 text-indigo-600"
                 fill="none"
                 viewBox="0 0 24 24"
                 stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                      d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/>
            </svg>
        </div>
    </div>

    <!-- title -->
    <h1 class="text-3xl font-semibold text-gray-800 mb-2">
        429 — ใช้งานถี่เกินไป
    </h1>

    <!-- description -->
    <p class="text-gray-600 leading-relaxed mb-6">
        ระบบตรวจพบว่าคุณส่งคำขอเข้ามาถี่เกินไปในช่วงเวลาสั้น ๆ<br>
        เพื่อความปลอดภัย กรุณารอสักครู่แล้วลองใหม่อีกครั้ง
    </p>

    <!-- hint -->
    <div class="bg-indigo-50 text-indigo-700 text-sm rounded-lg px-4 py-3 mb-6">
        ⏳ กรุณารอ <strong>2–3 นาที</strong> ก่อนลองใหม่อีกครั้ง
    </div>

    <!-- actions
    <div class="flex flex-col gap-3">
        <a href="{{ url()->previous() }}"
           class="w-full px-4 py-3 rounded-lg bg-indigo-600 text-white font-medium
                  hover:bg-indigo-700 transition">
            กลับไปหน้าก่อนหน้า
        </a>

        <a href="{{ url('/') }}"
           class="w-full px-4 py-3 rounded-lg bg-gray-100 text-gray-700 font-medium
                  hover:bg-gray-200 transition">
            กลับหน้าแรก
        </a>
    </div> -->

</div>
</body>
</html>
