<?php

namespace App\Providers;

use Illuminate\Support\Facades\Auth;
use Illuminate\Support\ServiceProvider;
use Inertia\Inertia;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        \Illuminate\Foundation\Http\Middleware\VerifyCsrfToken::except([
            '/exams/*',
        ]);

        Inertia::share([
            'auth.student' => function () {
                return Auth::guard('student')->user() ? Auth::guard('student')->user()->only('id', 'name', 'number', 'room') : null;
            },
//            // You can also share flash messages or errors
//            'flash' => function () {
//                return [
//                    'success' => session('success'),
//                    'error' => session('error'),
//                ];
//            },
        ]);
    }
}
