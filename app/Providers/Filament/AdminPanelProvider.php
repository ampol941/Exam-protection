<?php

namespace App\Providers\Filament;

use Filament\Http\Middleware\Authenticate;
use Filament\Http\Middleware\AuthenticateSession;
use Filament\Http\Middleware\DisableBladeIconComponents;
use Filament\Http\Middleware\DispatchServingFilamentEvent;
use Filament\Pages\Dashboard;
use Filament\Panel;
use Filament\PanelProvider;
use Filament\Navigation\NavigationItem;
use Filament\Support\Colors\Color;
use Filament\Support\Icons\Heroicon;
use Filament\Widgets\AccountWidget;
use Illuminate\Cookie\Middleware\AddQueuedCookiesToResponse;
use Illuminate\Cookie\Middleware\EncryptCookies;
use Illuminate\Foundation\Http\Middleware\VerifyCsrfToken;
use Illuminate\Routing\Middleware\SubstituteBindings;
use Illuminate\Session\Middleware\StartSession;
use Illuminate\View\Middleware\ShareErrorsFromSession;

class AdminPanelProvider extends PanelProvider
{
    public function panel(Panel $panel): Panel
    {
        return $panel
            ->default()
            ->id('admin')
            ->path('admin')
            ->login()
            // ให้หน้าผู้ดูแลเข้ากับเว็บหลัก: สีน้ำเงินเดียวกับ MUI โลโก้ และฟอนต์ Kanit
            ->colors([
                // เฉดน้ำเงินชุดเดียวกับ Material UI ของหน้าครู ให้เฉด 600 เป็น #1976d2 เหมือนปุ่มหลักของเว็บ
                // ถ้าให้ Filament สร้างเฉดเอง ปุ่มจะออกฟ้าอ่อนกับตัวหนังสือดำ
                'primary' => array_map(fn (string $hex) => Color::convertToOklch($hex), [
                    50 => '#e3f2fd',
                    100 => '#bbdefb',
                    200 => '#90caf9',
                    300 => '#64b5f6',
                    400 => '#42a5f5',
                    500 => '#1e88e5',
                    600 => '#1976d2',
                    700 => '#1565c0',
                    800 => '#0d47a1',
                    900 => '#0b3c86',
                    950 => '#072a5e',
                ]),
            ])
            // หน้าครูและนักเรียนเป็นสีสว่างเสมอ ไม่ให้หน้าผู้ดูแลเปลี่ยนเป็นธีมมืดตามเครื่อง
            ->darkMode(false)
            ->defaultAvatarProvider(\App\Filament\AvatarProviders\InitialsAvatarProvider::class)
            // ทางกลับไปหน้าครู คู่กับปุ่ม "ผู้ดูแลระบบ" ในแถบเมนูของหน้าครู
            ->navigationItems([
                NavigationItem::make('กลับไปหน้าหลัก')
                    ->url('/forms')
                    ->icon(Heroicon::OutlinedArrowUturnLeft)
                    ->sort(-1),
            ])
            ->brandName('ระบบแบบทดสอบออนไลน์')
            ->brandLogo(fn () => view('filament.brand-logo'))
            ->brandLogoHeight('2.75rem')
            ->favicon(asset('logo.png'))
            ->font('Kanit')
            ->discoverResources(in: app_path('Filament/Resources'), for: 'App\Filament\Resources')
            ->discoverPages(in: app_path('Filament/Pages'), for: 'App\Filament\Pages')
            ->pages([
                Dashboard::class,
            ])
            ->discoverWidgets(in: app_path('Filament/Widgets'), for: 'App\Filament\Widgets')
            ->widgets([
                AccountWidget::class,
            ])
            ->middleware([
                EncryptCookies::class,
                AddQueuedCookiesToResponse::class,
                StartSession::class,
                AuthenticateSession::class,
                ShareErrorsFromSession::class,
                VerifyCsrfToken::class,
                SubstituteBindings::class,
                DisableBladeIconComponents::class,
                DispatchServingFilamentEvent::class,
            ])
            ->authMiddleware([
                Authenticate::class,
            ]);
    }
}
