<!DOCTYPE html>
<html lang="th">
<head>
    <meta charset="UTF-8">
    <title>ระบบกำลังปรับปรุง</title>
    <meta name="viewport" content="width=device-width, initial-scale=1">

        <link rel="icon" type="image/png" sizes="32x32" href="/logo.png">
        <link rel="icon" type="image/png" sizes="16x16" href="/logo.png">
        <link rel="icon" type="image/png" href="/logo.png">
    <!-- Bootstrap 5 -->
    <link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.2/dist/css/bootstrap.min.css" rel="stylesheet">

    <style>
        body {
            min-height: 100vh;
            color: #fff;
        }
        .card {
            border-radius: 1.25rem;
            box-shadow: 0 20px 40px rgba(0,0,0,.2);
        }
        .spinner-border {
            width: 3rem;
            height: 3rem;
        }
    </style>
</head>
<body class="d-flex align-items-center justify-content-center">

    <div class="container">
        <div class="row justify-content-center">
            <div class="col-lg-6 col-md-8">
                <div class="card bg-white text-dark text-center p-4">
                    <div class="card-body">

                        <div class="mb-4">
                            <div class="spinner-border text-primary" role="status"></div>
                        </div>

                        <h2 class="fw-bold mb-3">🛠 ระบบกำลังปรับปรุง</h2>

                        <p class="text-muted mb-4">
                            ขณะนี้เว็บไซต์อยู่ระหว่างการปรับปรุงระบบ<br>
                            เพื่อเพิ่มประสิทธิภาพและความปลอดภัย
                        </p>

                        @if(isset($exception) && method_exists($exception, 'getMessage') && $exception->getMessage())
                            <div class="alert alert-warning">
                                {{ $exception->getMessage() }}
                            </div>
                        @endif

                        <small class="text-muted">
                            กรุณาลองใหม่อีกครั้งในภายหลัง
                        </small>

                    </div>
                </div>
            </div>
        </div>
    </div>

</body>
</html>
