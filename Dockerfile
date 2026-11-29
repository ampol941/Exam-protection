# FormGuard: PHP 8.3 + Apache ในคอนเทนเนอร์เดียว ฐานข้อมูลอยู่ในคอนเทนเนอร์ db (ดู compose.yaml)
# วิธีใช้: docs/DEPLOYMENT.md หัวข้อ "ติดตั้งด้วย Docker"

# ---------- base: PHP + extension ที่ Laravel/Filament/นำเข้า Excel/backup ต้องใช้ ----------
FROM php:8.3-apache-bookworm AS base

RUN apt-get update \
    && apt-get install -y --no-install-recommends \
        libicu-dev libzip-dev libpng-dev libjpeg62-turbo-dev libfreetype6-dev \
        unzip \
        # mysqldump สำหรับ backup รายวัน (spatie/laravel-backup)
        default-mysql-client \
    && docker-php-ext-configure gd --with-freetype --with-jpeg \
    && docker-php-ext-install -j"$(nproc)" pdo_mysql intl zip gd bcmath pcntl exif opcache \
    && rm -rf /var/lib/apt/lists/*

# ---------- build: ติดตั้ง dependency และ build หน้าเว็บ ----------
# ปลั๊กอิน Wayfinder ของ Vite เรียก php artisan ระหว่าง build จึงต้องมีทั้ง PHP และ Node
FROM base AS build

COPY --from=composer:2 /usr/bin/composer /usr/bin/composer
COPY --from=node:22-bookworm-slim /usr/local/bin/node /usr/local/bin/node
COPY --from=node:22-bookworm-slim /usr/local/lib/node_modules /usr/local/lib/node_modules
RUN ln -s ../lib/node_modules/npm/bin/npm-cli.js /usr/local/bin/npm

WORKDIR /app

COPY composer.json composer.lock ./
RUN composer install --no-dev --no-scripts --no-autoloader --prefer-dist --no-interaction

COPY package.json package-lock.json ./
RUN npm ci

COPY . .

# .env ชั่วคราวให้ artisan บูตได้ตอน build เท่านั้น ค่าจริงมาจาก .env.docker ตอนรัน
RUN cp .env.example .env \
    && composer dump-autoload --optimize --no-dev \
    && php artisan key:generate --force \
    && npm run build \
    && rm -rf node_modules .env bootstrap/cache/*.php

# ---------- app: image ที่ใช้รันจริง ----------
FROM base AS app

ENV APACHE_DOCUMENT_ROOT=/var/www/html/public

COPY docker/php.ini /usr/local/etc/php/conf.d/zz-formguard.ini
COPY docker/apache.conf /etc/apache2/sites-available/000-default.conf
# โค้ดที่คัดลอกมาจาก Windows (zip หรือแก้ด้วย Notepad) อาจขึ้นบรรทัดแบบ CRLF ลบ \r ทิ้ง ไม่อย่างนั้น Apache อ่านค่าผิด
RUN sed -i 's/\r$//' /usr/local/etc/php/conf.d/zz-formguard.ini /etc/apache2/sites-available/000-default.conf \
    && a2enmod rewrite headers \
    && echo "ServerTokens Prod" >> /etc/apache2/conf-available/security.conf \
    && echo "ServerSignature Off" >> /etc/apache2/conf-available/security.conf

WORKDIR /var/www/html
COPY --from=build --chown=www-data:www-data /app /var/www/html

# โฟลเดอร์ที่ต้องเขียนได้ และเป็น volume เก็บข้อมูลถาวร (compose.yaml)
RUN mkdir -p public/uploads/questions storage/app/private storage/framework/cache storage/framework/sessions \
        storage/framework/views storage/logs bootstrap/cache \
    && chown -R www-data:www-data storage bootstrap/cache public/uploads

COPY docker/entrypoint.sh /usr/local/bin/formguard-entrypoint
# สคริปต์ที่มี CRLF รันไม่ได้ (ขึ้น "no such file or directory" แล้วคอนเทนเนอร์หยุดทันที)
RUN sed -i 's/\r$//' /usr/local/bin/formguard-entrypoint \
    && chmod +x /usr/local/bin/formguard-entrypoint

EXPOSE 80
ENTRYPOINT ["formguard-entrypoint"]
CMD ["apache2-foreground"]
