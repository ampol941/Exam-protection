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

### 3.1 เตรียมชั้นเรียน

นักเรียนต้องเลือกชั้นตอนสมัคร จึงต้องมีชั้นเรียนก่อน:
1. ครูเพิ่มชั้นได้ในหน้าสร้างหรือแก้ไขแบบทดสอบ ที่ช่อง "ชั้นเรียนที่สอบ" หรือผู้ดูแลเพิ่มที่ `/admin` เมนูชั้นเรียน กรอกชั้น (เช่น ชอธ.) และห้อง (เช่น 3/1) แยกกัน ห้องปล่อยว่างได้
2. แจ้งนักเรียนให้สมัครที่ `/student/register` แล้วเข้าสู่ระบบที่ `/student/login`
3. ครูเลือกชั้นที่จะสอบในแบบทดสอบแต่ละชุด ถ้าไม่เลือก จะไม่มีนักเรียนคนใดเข้าสอบได้

### 3.1.1 นำเข้ารายชื่อนักเรียนและวิชาจากไฟล์ (ทำเมื่อไหร่ก็ได้)

เมื่อได้ไฟล์จากงานทะเบียน ให้นำเข้าที่ `/admin` เมนู "นำเข้าข้อมูล":
1. ดาวน์โหลดไฟล์ตัวอย่างที่มุมขวาบน หรือใช้ไฟล์จากระบบทะเบียนได้เลย ถ้าหัวตารางเป็นชื่อทั่วไป เช่น รหัสนักศึกษา, ชื่อ-นามสกุล, กลุ่มเรียน หรือ ชั้น + ห้อง
2. ไฟล์ต้องเป็น .xlsx หรือ .csv ถ้าเป็น .xls ให้เปิดใน Excel แล้วบันทึกเป็น .xlsx ก่อน คอลัมน์เลขประจำตัวควรตั้งเป็นข้อความ ไม่อย่างนั้นเลข 0 ข้างหน้าจะหาย
3. กด "ตรวจไฟล์" แล้วดูผล แถวที่ผิดจะบอกเลขแถวใน Excel จากนั้นกด "นำเข้า" นำเข้าซ้ำได้ ไม่สร้างซ้ำ
4. นักเรียนที่นำเข้ายังไม่มีรหัสผ่าน ให้แจ้งนักเรียนเข้า `/student/register` แล้วกรอกเลขประจำตัวและชื่อ-นามสกุลให้ตรงทะเบียน เพื่อตั้งรหัสผ่านครั้งแรก

ไฟล์ใหญ่หรือทำบนเซิร์ฟเวอร์: `php artisan import:data students รายชื่อ.xlsx --dry-run` (ตรวจ) แล้วรันซ้ำโดยไม่ใส่ `--dry-run`

### 3.1.2 สอบแก้ (สำหรับครู)

1. ในหน้าแก้ไขแบบทดสอบ ใส่ "เกณฑ์ผ่าน" (เช่น 6 จาก 10) และจำนวนครั้งที่สอบแก้ได้ เว้นว่างเกณฑ์ผ่านถ้าไม่ต้องการสอบแก้
2. หลังสอบรอบแรกและตรวจข้อเขียนครบ กด "เปิดสอบแก้" ในหน้าคุมสอบ นักเรียนที่ไม่ผ่านจะได้รับแจ้งเตือนและเห็นปุ่ม "สอบแก้" ในหน้าผลสอบ
3. คะแนนสอบแก้คิดได้ไม่เกินเกณฑ์ผ่าน และถ้าได้น้อยกว่ารอบแรกจะใช้คะแนนรอบแรก ระหว่างเปิดสอบแก้ ระบบซ่อนเฉลยไว้
4. กด "ปิดสอบแก้" เมื่อครบกำหนด จากนั้นเปิดเฉลยได้ตามปกติจากปุ่มเผยแพร่ผลสอบ

### 3.2 เตรียมภาคเรียน วิชา และรายวิชา

รายวิชาใช้จัดข้อสอบตามวิชา นักเรียนเลือกวิชาแล้วเห็นข้อสอบของวิชานั้น:
1. ผู้ดูแลเพิ่มภาคเรียนที่ `/admin` เมนู "ภาคเรียน" (เช่น ปี 2569 ภาค 2) และเปิด "เป็นภาคเรียนปัจจุบัน"
2. วิชาตามหลักสูตรเพิ่มล่วงหน้าที่เมนู "วิชา" (นำเข้าจาก Excel ได้) หรือให้ครูพิมพ์รหัสวิชาใหม่ตอนสร้างรายวิชาก็ได้
3. ผู้ดูแลสร้างรายวิชาและเลือกครูผู้สอนที่เมนู "รายวิชา" หรือครูสร้างเองที่ `/courses` แล้วเลือกชั้นเรียน นักเรียนในชั้นจะลงทะเบียนอัตโนมัติ
4. ครูสร้างข้อสอบในรายวิชา หรือนำแบบทดสอบที่มีอยู่เข้ารายวิชา และดู "สรุปคะแนนสอบ" ของทั้งวิชาได้ (ส่งออก Excel ได้)
5. จบภาคแล้ว ให้ครูเปลี่ยนสถานะรายวิชาเป็น "จบภาคแล้ว" แทนการลบ นักเรียนจะยังดูผลสอบย้อนหลังได้
6. การแจ้งเตือน (กระดิ่ง) ส่งทันทีโดยไม่ต้องรัน queue worker และ cron ในข้อ 8 ลบรายการที่อ่านแล้วเกิน 90 วันให้เอง

ระบบเลิกใช้บทเรียน งาน สมุดคะแนน เช็คชื่อ ประกาศ และกระดานถามตอบตั้งแต่ 26 พ.ย. 2569 (migration `2026_11_26_000001_reduce_courses_to_exams` ลบตารางและไฟล์ใน `storage/app/private/{lessons,assignments,submissions}`) ถ้าเซิร์ฟเวอร์เดิมมีข้อมูลเหล่านี้ ให้ backup ก่อน `php artisan migrate`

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
    client_max_body_size 100M;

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
post_max_size = 100M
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

## ติดตั้งด้วย Docker (ทางเลือก)

ใช้แทนขั้นตอน "ติดตั้งครั้งแรก" ข้างบนได้ทั้งหมด ไม่ต้องลง PHP, Apache หรือ MySQL เอง และได้ระบบเหมือนกันทุกเครื่อง

| คอนเทนเนอร์ | หน้าที่ |
|---|---|
| `app` | เว็บ (Apache + PHP 8.3) รัน migration ให้ทุกครั้งที่เริ่ม |
| `scheduler` | งานตามเวลา: backup รายวัน และลบการแจ้งเตือนที่อ่านแล้วเกิน 90 วัน |
| `db` | MySQL 8.0 |

ข้อมูลถาวรเก็บใน volume `db`, `storage` (log, session และไฟล์ชั่วคราวของการนำเข้า) และ `uploads` (รูปข้อสอบ) ไม่หายเมื่อปิดหรือ build ใหม่

### 1. ติดตั้ง Docker
- Windows / Mac: ติดตั้ง Docker Desktop (Windows ต้องเปิด WSL2 ควรมี RAM 8 GB ขึ้นไป)
- Ubuntu:
  ```bash
  sudo apt install docker.io docker-compose-v2
  sudo usermod -aG docker $USER      # แล้ว log out / log in ใหม่หนึ่งครั้ง
  ```

### 2. ตั้งค่า
```bash
git clone https://github.com/ampol941/Exam-protection.git formguard
cd formguard
cp .env.docker.example .env.docker
nano .env.docker     # ตั้ง APP_URL, DB_PASSWORD = MYSQL_PASSWORD, MYSQL_ROOT_PASSWORD, BACKUP_ARCHIVE_PASSWORD
docker compose build
docker compose run --rm --no-deps app php artisan key:generate --show
```
นำค่าที่ได้ (ขึ้นต้นด้วย `base64:`) ไปใส่ `APP_KEY` ใน `.env.docker` ถ้าย้ายจากเครื่องเดิม ใช้ `APP_KEY` เดิมแทน

### 3. เปิดระบบและสร้างผู้ดูแล
```bash
docker compose up -d
docker compose exec app php artisan user:save admin@example.ac.th --name="ผู้ดูแลระบบ" --role=admin
```
เปิดเว็บที่ `http://IP-ของเครื่อง:8080` ถ้าต้องการพอร์ตอื่น รัน `APP_PORT=80 docker compose up -d`

### 4. ย้ายข้อมูลจากเครื่องเดิม (ถ้ามี)
ที่เครื่องเดิม เตรียมไฟล์ตามหัวข้อ "ย้ายข้อมูลจากเครื่องเดิม" ด้านล่าง (`formguard.sql`, `uploads.tar.gz`, `private.tar.gz`) แล้วที่เครื่องใหม่:
```bash
docker compose exec -T db sh -c 'mysql -uroot -p"$MYSQL_ROOT_PASSWORD" "$MYSQL_DATABASE"' < formguard.sql
docker compose exec -T app tar xzf - -C public < uploads.tar.gz
docker compose exec -T app tar xzf - -C storage/app < private.tar.gz
docker compose exec app chown -R www-data:www-data public/uploads storage/app/private
docker compose restart app     # รัน migration ที่ยังไม่ได้รันกับข้อมูลเดิม
```

### คำสั่งที่ใช้บ่อย
| ต้องการ | คำสั่ง |
|---|---|
| ดูสถานะ | `docker compose ps` |
| ดู log | `docker compose logs -f app` |
| ปิด (ข้อมูลยังอยู่) | `docker compose down` |
| อัปเดตเป็นโค้ดใหม่ | `git pull && docker compose up -d --build` |
| แก้ `.env.docker` แล้ว | `docker compose up -d` (สร้างคอนเทนเนอร์ใหม่ด้วยค่าใหม่) |
| คำสั่ง artisan | `docker compose exec app php artisan ...` |
| สำรองฐานข้อมูลด้วยมือ | `docker compose exec -T db sh -c 'mysqldump -uroot -p"$MYSQL_ROOT_PASSWORD" --single-transaction "$MYSQL_DATABASE"' > backup.sql` |

**อย่ารัน `docker compose down -v`** ตัวเลือก `-v` ลบ volume คือลบฐานข้อมูลและไฟล์ทั้งหมด

### HTTPS และ proxy
- คอนเทนเนอร์ให้บริการแบบ http บนพอร์ต 8080 ถ้าใช้สอบผ่านอินเทอร์เน็ต ให้วาง nginx, Caddy หรือ Cloudflare Tunnel ไว้ข้างหน้าเพื่อทำ HTTPS แล้วตั้ง `APP_URL` เป็น `https://...`
- `TRUSTED_PROXIES` ใน `.env.docker` เชื่อ proxy บนเครื่องเดียวกันที่เข้ามาทางเครือข่าย Docker (`172.16.0.0/12`) แล้ว ถ้า proxy อยู่เครื่องอื่น เพิ่ม IP ของเครื่องนั้น

## ย้ายข้อมูลจากเครื่องเดิม

```bash
# เครื่องเดิม
mysqldump --single-transaction -u root -p eyeguard > formguard.sql
tar czf uploads.tar.gz -C public uploads
tar czf private.tar.gz -C storage/app private

# เครื่องใหม่ (ทำก่อน php artisan migrate)
mysql -u formguard -p formguard < formguard.sql
tar xzf uploads.tar.gz -C public
tar xzf private.tar.gz -C storage/app
sudo chown -R www-data:www-data public/uploads storage/app/private
php artisan migrate --force
```

- **รูปข้อสอบไม่อยู่ใน git** ต้องคัดลอก `public/uploads` เอง (`storage/app/private` มีแค่ไฟล์ชั่วคราวของการนำเข้า)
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
| นักเรียนลืมรหัสผ่านหรือย้ายชั้น | `/admin` เมนูนักเรียน แล้วแก้ไขบัญชีนั้น |
| มีคนสมัครด้วยเลขประจำตัวของคนอื่น | `/admin` เมนูนักเรียน ลบบัญชีนั้น แล้วให้เจ้าของตัวจริงสมัครใหม่ ผลสอบเดิมยังอยู่ |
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
