<!DOCTYPE html>
<html lang="th">
<head>
    <meta charset="UTF-8">
    <title>@yield('title', 'FormGuard ระบบแบบทดสอบออนไลน์')</title>

    <meta name="viewport" content="width=device-width, initial-scale=1">
    <link rel="icon" type="image/png" href="/logo.png">

    {{-- Bootstrap 5 & Google Fonts --}}
    <link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.2/dist/css/bootstrap.min.css" rel="stylesheet">
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=Kanit:wght@300;400;500;600;700&display=swap" rel="stylesheet">

    <style>
        body {
            font-family: 'Kanit', sans-serif;
            background-color: #f8f9fa;
            color: #333333;
        }
        .navbar-brand {
            font-size: 1.15rem;
            letter-spacing: 0.3px;
        }
        .nav-link {
            font-weight: 400;
        }
        footer {
            font-size: 0.9rem;
            color: #6c757d;
        }
    </style>
</head>
<body>

    {{-- Navbar --}}
    <nav class="navbar navbar-expand-lg navbar-dark bg-dark sticky-top shadow-sm">
        <div class="container">
            <a class="navbar-brand d-flex align-items-center fw-bold" href="/">
                <img src="/logo.png" alt="FormGuard" width="26" height="26" class="me-2 rounded-1">
                FormGuard
            </a>
            <button class="navbar-toggler" type="button" data-bs-toggle="collapse" data-bs-target="#nav">
                <span class="navbar-toggler-icon"></span>
            </button>
            <div class="collapse navbar-collapse" id="nav">
                <ul class="navbar-nav ms-auto align-items-lg-center gap-1 gap-lg-2 py-2 py-lg-0">
                    <li class="nav-item">
                        <a class="nav-link {{ request()->is('privacy-policy') ? 'active text-white fw-medium' : '' }}" href="/privacy-policy">
                            นโยบายความเป็นส่วนตัว
                        </a>
                    </li>
                    <li class="nav-item">
                        <a class="nav-link {{ request()->is('terms-of-service') ? 'active text-white fw-medium' : '' }}" href="/terms-of-service">
                            ข้อกำหนดการใช้งาน
                        </a>
                    </li>
                    <li class="nav-item ms-lg-2 mt-2 mt-lg-0">
                        <a href="{{ $backUrl ?? '/' }}" class="btn btn-primary btn-sm px-3 py-1.5 d-inline-flex align-items-center gap-1.5 shadow-sm rounded-2">
                            <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" fill="currentColor" viewBox="0 0 16 16">
                                <path d="M8.707 1.5a1 1 0 0 0-1.414 0L.646 8.146a.5.5 0 0 0 .708.708L2 8.207V13.5A1.5 1.5 0 0 0 3.5 15h9a1.5 1.5 0 0 0 1.5-1.5V8.207l.646.647a.5.5 0 0 0 .708-.708L13 5.793V2.5a.5.5 0 0 0-.5-.5h-1a.5.5 0 0 0-.5.5v1.293zM13 7.207V13.5a.5.5 0 0 1-.5.5h-9a.5.5 0 0 1-.5-.5V7.207l5-5z"/>
                            </svg>
                            ย้อนกลับ
                        </a>
                    </li>
                </ul>
            </div>
        </div>
    </nav>

    {{-- Content --}}
    <main>
        @yield('content')
    </main>

    {{-- Footer --}}
    <footer class="bg-white border-top mt-5">
        <div class="container py-4 text-center">
            <div class="mb-2 fw-medium text-dark">
                © {{ date('Y') }} FormGuard ระบบแบบทดสอบออนไลน์
            </div>
            <div class="small">
                <a href="/" class="text-decoration-none me-2">หน้าหลัก</a>
                |
                <a href="/privacy-policy" class="text-decoration-none mx-2">
                    นโยบายความเป็นส่วนตัว
                </a>
                |
                <a href="/terms-of-service" class="text-decoration-none ms-2">
                    ข้อกำหนดการใช้งาน
                </a>
            </div>
        </div>
    </footer>

    {{-- Bootstrap JS --}}
    <script src="https://cdn.jsdelivr.net/npm/bootstrap@5.3.2/dist/js/bootstrap.bundle.min.js"></script>
</body>
</html>
