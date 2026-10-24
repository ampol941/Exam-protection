<!DOCTYPE html>
<html lang="th">
<head>
    <meta charset="UTF-8">
    <title>@yield('title', 'ระบบแบบทดสอบออนไลน์')</title>

    <meta name="viewport" content="width=device-width, initial-scale=1">

    {{-- Bootstrap 5 --}}
    <link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.2/dist/css/bootstrap.min.css" rel="stylesheet">

    <style>
        body {
            background-color: #f8f9fa;
        }
        footer {
            font-size: 0.9rem;
            color: #6c757d;
        }
    </style>
</head>
<body>

    {{-- Navbar --}}
    <nav class="navbar navbar-expand-lg navbar-dark bg-dark">
        <div class="container">
            <a class="navbar-brand" href="/">
                ระบบแบบทดสอบออนไลน์
            </a>
            <button class="navbar-toggler" type="button" data-bs-toggle="collapse" data-bs-target="#nav">
                <span class="navbar-toggler-icon"></span>
            </button>
            <div class="collapse navbar-collapse" id="nav">
                <ul class="navbar-nav ms-auto">
                    <li class="nav-item">
                        <a class="nav-link" href="/privacy-policy">นโยบายความเป็นส่วนตัว</a>
                    </li>
                    <li class="nav-item">
                        <a class="nav-link" href="/terms-of-service">ข้อตกลงการใช้งาน</a>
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
    <footer class="bg-light border-top mt-5">
        <div class="container py-3 text-center">
            <div>
                © {{ date('Y') }} ระบบแบบทดสอบออนไลน์
            </div>
            <div>
                <a href="/privacy-policy" class="text-decoration-none me-2">
                    นโยบายความเป็นส่วนตัว
                </a>
                |
                <a href="/terms-of-service" class="text-decoration-none ms-2">
                    ข้อตกลงการใช้งาน
                </a>
            </div>
        </div>
    </footer>

    {{-- Bootstrap JS --}}
    <script src="https://cdn.jsdelivr.net/npm/bootstrap@5.3.2/dist/js/bootstrap.bundle.min.js"></script>
</body>
</html>
