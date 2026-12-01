#!/bin/sh
# เริ่มคอนเทนเนอร์: ตรวจค่าตั้งค่า รอฐานข้อมูล รัน migration (เฉพาะคอนเทนเนอร์ app) แล้วจึงรันคำสั่งหลัก
set -e

cd /var/www/html

# artisan ต้องรันในชื่อ www-data ไม่อย่างนั้นไฟล์ cache/log จะเป็นของ root และ Apache เขียนต่อไม่ได้
as_www() {
    if [ "$(id -u)" = "0" ]; then
        runuser -u www-data -- "$@"
    else
        "$@"
    fi
}

# สร้างคีย์ใหม่ไม่ต้องมีคีย์เดิมและไม่ต้องรอฐานข้อมูล
case "$*" in
    *"artisan key:generate"*) exec "$@" ;;
esac

if [ -z "$APP_KEY" ]; then
    echo "ยังไม่ได้ตั้ง APP_KEY ใน .env.docker" >&2
    echo "สร้างด้วย: docker compose run --rm --no-deps app php artisan key:generate --show แล้วนำค่าไปใส่" >&2
    echo "หรือ: echo \"base64:\$(openssl rand -base64 32)\"" >&2
    exit 1
fi

# volume ใหม่ว่างเปล่า: สร้างโฟลเดอร์ที่ Laravel ต้องใช้ และให้ www-data เขียนได้
if [ "$(id -u)" = "0" ]; then
    mkdir -p storage/app/private storage/framework/cache storage/framework/sessions storage/framework/views \
        storage/logs public/uploads/questions
    chown -R www-data:www-data storage public/uploads bootstrap/cache
fi

# รอฐานข้อมูลพร้อม (MySQL เปิดครั้งแรกใช้เวลาสร้างข้อมูลสักพัก)
tries=0
until php -r 'try { new PDO("mysql:host=".getenv("DB_HOST").";port=".(getenv("DB_PORT") ?: 3306), getenv("DB_USERNAME"), getenv("DB_PASSWORD")); } catch (Throwable $e) { exit(1); }' 2>/dev/null; do
    tries=$((tries + 1))
    if [ "$tries" -ge 60 ]; then
        echo "เชื่อมต่อฐานข้อมูลไม่ได้ ตรวจ DB_HOST, DB_USERNAME, DB_PASSWORD ใน .env.docker" >&2
        exit 1
    fi
    echo "รอฐานข้อมูล... ($tries)"
    sleep 2
done

if [ "${RUN_MIGRATIONS:-false}" = "true" ]; then
    as_www php artisan migrate --force
fi

# cache ค่าตั้งค่า route และ event ให้เร็วขึ้น (ค่าใหม่จาก .env.docker มีผลเมื่อรีสตาร์ตคอนเทนเนอร์)
# ไม่ใช้ optimize/view:cache เพราะ view หน้า error ของ Laravel เองคอมไพล์ล่วงหน้าไม่ได้ view จะคอมไพล์ตอนเปิดครั้งแรกแทน
as_www php artisan config:cache
as_www php artisan route:cache
as_www php artisan event:cache

exec "$@"
