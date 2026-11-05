# คู่มือติดตั้ง FormGuard บนเซิร์ฟเวอร์

คู่มือนี้ใช้ Ubuntu กับ nginx เป็นตัวอย่าง และสมมติว่าโปรเจกต์อยู่ที่ `/var/www/formguard`

## สิ่งที่ต้องมี

| รายการ | รายละเอียด |
|---|---|
| PHP | 8.2 ขึ้นไป พร้อม FPM และส่วนเสริม `pdo_mysql`, `mbstring`, `xml`, `curl`, `zip`, `intl`, `fileinfo` |
| ฐานข้อมูล | MySQL 8 หรือ MariaDB ที่ใช้ `utf8mb4` |
| Web server | nginx หรือ Apache ห้ามใช้ `php artisan serve` สอบจริง |
| เครื่องมือ | Composer 2, Node.js 22 (ใช้ตอน build เท่านั้น), `mysqldump` (ใช้ตอน backup) |
| HTTPS | ควรมีโดเมนและใบรับรอง เพราะรหัสผ่านและคำตอบส่งผ่านเส้นทางนี้ |
| อินเทอร์เน็ตขาออกของเซิร์ฟเวอร์ | `docs.google.com` (นำเข้า Google Form), Google Drive (backup) |
| อินเทอร์เน็ตขาออกของเครื่องผู้ใช้ | Google Fonts และ `cdn.jsdelivr.net` (ฟอนต์และไฟล์ประกอบหน้าเว็บ) |

## ติดตั้งครั้งแรก

### 1. เตรียมโค้ดและฐานข้อมูล

```bash
cd /var/www
git clone https://github.com/ampol941/Exam-protection.git formguard
cd formguard

mysql -u root -p -e "
  CREATE DATABASE formguard CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
  CREATE USER 'formguard'@'localhost' IDENTIFIED BY 'ตั้งรหัสผ่านที่นี่';
  GRANT ALL PRIVILEGES ON formguard.* TO 'formguard'@'localhost';"

cp docs/env.production.example .env
nano .env                       # กรอก APP_URL, DB_PASSWORD, BACKUP_ARCHIVE_PASSWORD
```

`VITE_*` ถูกฝังตอน build ถ้าเปลี่ยนค่าเหล่านี้ต้องรัน `npm run build` ใหม่

### 2. ติดตั้งและ build

```bash
composer install --no-dev --optimize-autoloader
php artisan key:generate --force
npm ci
npm run build
php artisan migrate --force
```

**อย่ารัน `php artisan db:seed` เพื่อสร้างบัญชี** seeder ไม่สร้างบัญชีให้แล้ว ให้ใช้คำสั่งในข้อ 3

### 3. สร้างบัญชีผู้ดูแลคนแรก

```bash
php artisan user:save admin@example.ac.th --name="ผู้ดูแลระบบ" --role=admin
```

ระบบจะถามรหัสผ่าน ถ้าปล่อยว่างจะสุ่มให้และแสดงครั้งเดียว จากนั้นจัดการบัญชีอาจารย์ได้ที่ `/admin`

### 4. สิทธิ์ไฟล์

```bash
sudo chown -R www-data:www-data storage bootstrap/cache
mkdir -p public/uploads/questions
sudo chown -R www-data:www-data public/uploads
chmod 600 .env
```

### 5. Cache สำหรับ production

```bash
php artisan optimize
```

ต้องรันคำสั่งนี้ใหม่ทุกครั้งหลังแก้ `.env` หรือโค้ด

### 6. nginx

ต้องชี้ `root` ไปที่ `public/` เท่านั้น เพราะรากโปรเจกต์มีไฟล์ `.env`

```nginx
server {
    listen 443 ssl;
    server_name exam.example.ac.th;
    root /var/www/formguard/public;
    index index.php;

    ssl_certificate     /path/to/fullchain.pem;
    ssl_certificate_key /path/to/privkey.pem;

    # ต้องไม่น้อยกว่าไฟล์ Word สูงสุดที่ระบบรับ (25MB)
    client_max_body_size 30M;

    location / {
        try_files $uri $uri/ /index.php?$query_string;
    }

    # รัน PHP ได้เฉพาะ index.php กันไฟล์ที่อัปโหลดเข้ามาถูกรันเป็นโค้ด
    location = /index.php {
        fastcgi_pass unix:/run/php/php8.3-fpm.sock;
        fastcgi_param SCRIPT_FILENAME $realpath_root$fastcgi_script_name;
        include fastcgi_params;
    }

    location ~ \.php$ { return 404; }
    location ~ /\.(?!well-known) { deny all; }
}

server {
    listen 80;
    server_name exam.example.ac.th;
    return 301 https://$host$request_uri;
}
```

**ถ้าใช้ Apache:** เปิด `mod_rewrite` ชี้ `DocumentRoot` ไปที่ `public/` และปิดการรัน PHP ใน `public/uploads`

```apache
<Directory /var/www/formguard/public/uploads>
    php_admin_flag engine off
    AllowOverride None
</Directory>
```

### 7. PHP

ตั้งใน `php.ini` ของ FPM:

```ini
upload_max_filesize = 26M
post_max_size = 30M
memory_limit = 256M
opcache.enable = 1
```

ตั้งจำนวน worker ใน pool ของ FPM (`/etc/php/8.3/fpm/pool.d/www.conf`):

```ini
pm = dynamic
pm.max_children = 20
pm.start_servers = 5
pm.min_spare_servers = 5
pm.max_spare_servers = 10
```

`pm.max_children` เป็นค่าตั้งต้นสำหรับห้องขนาดหลายสิบคน ควรปรับตาม RAM และผลทดสอบโหลดบนเครื่องจริง

### 8. งานตามเวลา

จำเป็นต่อ backup รายวัน เพิ่มด้วย `sudo crontab -u www-data -e`:

```cron
* * * * * cd /var/www/formguard && php artisan schedule:run >> /dev/null 2>&1
```

### 9. Real-time (ไม่บังคับ)

ไม่ติดตั้งก็ใช้งานได้ หน้าคุมสอบจะรีเฟรชเองทุก 3 วินาที ถ้าต้องการอัปเดตทันที:

1. ตั้ง `BROADCAST_CONNECTION=reverb` และค่า `REVERB_*`, `VITE_REVERB_*` ใน `.env` แล้วรัน `npm run build`
2. ให้ supervisor รัน Reverb ตลอดเวลา

```ini
[program:formguard-reverb]
command=php /var/www/formguard/artisan reverb:start --host=127.0.0.1 --port=8080
user=www-data
autostart=true
autorestart=true
```

3. เพิ่มใน `server` ของ nginx

```nginx
location ~ ^/(app|apps)(/|$) {
    proxy_pass http://127.0.0.1:8080;
    proxy_http_version 1.1;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection "upgrade";
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_read_timeout 3600s;
}
```

## ย้ายข้อมูลจากเครื่องเดิม

```bash
# เครื่องเดิม
mysqldump --single-transaction -u root -p eyeguard > formguard.sql
tar czf uploads.tar.gz -C public uploads

# เครื่องใหม่ (ทำก่อน php artisan migrate)
mysql -u formguard -p formguard < formguard.sql
tar xzf uploads.tar.gz -C public
sudo chown -R www-data:www-data public/uploads
php artisan migrate --force
```

- **รูปข้อสอบไม่อยู่ใน git** ต้องคัดลอก `public/uploads` เอง
- **อย่าคัดลอก `APP_KEY` ผิดเครื่อง:** ถ้าใช้ `APP_KEY` ใหม่ ผู้ใช้ทุกคนจะถูกล็อกเอาต์ ควรย้ายนอกเวลาสอบ
- **ถ้า migration แจ้งว่าข้อมูลซ้ำ:** แปลว่ามีรหัสนักเรียนซ้ำในรอบสอบเดียวกัน หรือมีข้อสอบซ้ำของผู้เข้าสอบคนเดียวกัน ต้องตรวจและแก้ข้อมูลก่อนรันใหม่

## ตรวจหลังติดตั้ง

- [ ] เปิด `https://โดเมน/up` แล้วได้หน้าสถานะ
- [ ] ล็อกอินอาจารย์ และเปิด `/admin` ด้วยบัญชีผู้ดูแล
- [ ] สร้างแบบทดสอบ อัปโหลดรูป และนำเข้าไฟล์ Word กับลิงก์ Google Form
- [ ] เปิดลิงก์สอบจากมือถือ ตอบคำถาม ส่งข้อสอบ และดูผล
- [ ] เปิดหน้าคุมสอบ แล้วเห็นสถานะนักเรียนอัปเดต
- [ ] รัน `php artisan backup:run` แล้วเปิดไฟล์ใน Google Drive ด้วยรหัสผ่านได้
- [ ] ซ้อมสอบพร้อมกันตามจำนวนนักเรียนจริงอย่างน้อย 1 ครั้งก่อนใช้สอบ

## อัปเดตระบบ

ห้ามอัปเดตระหว่างมีการสอบ

```bash
php artisan down
git pull
composer install --no-dev --optimize-autoloader
npm ci && npm run build
php artisan migrate --force
php artisan optimize
sudo systemctl reload php8.3-fpm
php artisan up
```

## Backup และการกู้คืน

- ระบบสำรองทุกวันเวลา 00:00 ไปที่ Google Drive รวมฐานข้อมูล โค้ด และ `public/uploads`
- **ไฟล์ backup ไม่มี `.env` และรหัสผ่านของ backup** ต้องเก็บ 2 อย่างนี้แยกไว้ในที่ปลอดภัย เช่น password manager ถ้าทำหาย จะเปิดไฟล์ backup ไม่ได้
- ระบบแจ้งเตือนทางอีเมลเมื่อ backup ล้มเหลวไม่ได้ ถ้า `MAIL_MAILER=log` ให้ตรวจไฟล์ใน Google Drive เป็นระยะ

กู้คืน:

```bash
7z x backup.zip                      # หรือ unzip ถ้ารองรับ AES ใส่รหัสผ่าน BACKUP_ARCHIVE_PASSWORD
mysql -u formguard -p formguard < db-dumps/mysql-formguard.sql
cp -r public/uploads /var/www/formguard/public/
```

## จัดการบัญชี

| งาน | วิธี |
|---|---|
| เพิ่มอาจารย์หรือตั้งรหัสใหม่ | `/admin` เมนูผู้ใช้ หรือ `php artisan user:save อีเมล --name="ชื่อ"` |
| ผู้ดูแลลืมรหัสผ่าน | `php artisan user:save อีเมล` บนเซิร์ฟเวอร์ |
| ลบบัญชี | หน้าเว็บไม่มีปุ่มลบ เพราะจะลบแบบทดสอบและผลสอบทั้งหมดของอาจารย์คนนั้นไปด้วย |

## ปัญหาที่พบบ่อย

| อาการ | สาเหตุที่น่าจะเป็น | วิธีแก้ |
|---|---|---|
| ล็อกอินแล้วเด้งกลับ หรือขึ้น 419 | `APP_URL` เป็น `https` แต่เปิดด้วย `http` | ให้ scheme ตรงกัน แล้วรัน `php artisan optimize` |
| หน้าเว็บขาว ไฟล์ CSS/JS โหลดไม่ขึ้น | ไม่ได้ build หรือ `APP_URL` ไม่ตรงกับที่เปิด | รัน `npm run build` และตรวจ `APP_URL` |
| แก้ `.env` แล้วไม่มีผล | ค่าถูก cache ไว้ | รัน `php artisan optimize` |
| อัปโหลดไฟล์ไม่ผ่าน หรือขึ้น 413 | จำกัดขนาดไฟล์ | ตรวจ `client_max_body_size`, `upload_max_filesize`, `post_max_size` |
| นำเข้า Google Form ไม่ได้ | เซิร์ฟเวอร์ออกไป `docs.google.com` ไม่ได้ | ขอเปิด firewall |
| backup ไม่ทำงาน | ไม่ได้ตั้ง cron หรือค่า `GOOGLE_DRIVE_*` ว่าง | ตรวจข้อ 8 และ `.env` |
