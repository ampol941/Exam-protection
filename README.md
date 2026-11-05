# FormGuard

ระบบสอบออนไลน์พร้อมระบบป้องกันการทุจริต สำหรับอาจารย์และนักเรียน พัฒนาด้วย Laravel 12, Inertia, React และ Filament

## เริ่มพัฒนาในเครื่อง

```bash
composer install
npm ci
cp .env.example .env
php artisan key:generate
php artisan migrate
php artisan user:save admin@example.test --name="Admin" --role=admin
npm run build
php artisan serve --no-reload
```

รัน test ด้วย `php artisan test`

## ติดตั้งบนเซิร์ฟเวอร์

ดู [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)
