<?php

use App\Http\Middleware\HandleInertiaRequests;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Middleware\AddLinkHeadersForPreloadedAssets;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Symfony\Component\HttpFoundation\Response;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        commands: __DIR__.'/../routes/console.php',
        channels: __DIR__.'/../routes/channels.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        $middleware->replace(
            \Illuminate\Http\Middleware\TrustProxies::class,
            \App\Http\Middleware\TrustConfiguredProxies::class
        );

        // หน้าของนักเรียนอยู่ใต้ /student ใช้หน้าล็อกอินของนักเรียน ไม่ใช่ของครู
        $middleware->redirectGuestsTo(fn (Request $request) => $request->is('student', 'student/*')
            ? route('student.login')
            : route('login'));
        $middleware->redirectUsersTo(fn (Request $request) => $request->is('student', 'student/*')
            ? route('student.dashboard')
            : '/');

        $middleware->web(append: [
            HandleInertiaRequests::class,
            AddLinkHeadersForPreloadedAssets::class,
            \App\Http\Middleware\SecurityHeaders::class,
        ]);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $exceptions->respond(function (Response $response, Throwable $exception, Request $request) {
            if ($request->expectsJson() || $request->is('google/*') || $request->is('forms/upload-image') || $request->is('forms/import-word')) {
                if ($exception instanceof \Illuminate\Auth\AuthenticationException) {
                    return response()->json([
                        'error' => 'เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่',
                    ], 401);
                }

                if ($exception instanceof \Illuminate\Validation\ValidationException) {
                    return response()->json([
                        'error' => $exception->getMessage(),
                        'message' => $exception->getMessage(),
                        'errors' => $exception->errors(),
                    ], 422);
                }

                if ($response->getStatusCode() < 400) {
                    return $response;
                }

                $status = in_array($response->getStatusCode(), [400, 401, 403, 404, 413, 419, 429, 500, 503])
                    ? $response->getStatusCode()
                    : 500;

                // ไม่ส่งรายละเอียด error ภายในระบบ (เช่น SQL, path) ออกไปบน production
                $message = ($status >= 500 && !config('app.debug'))
                    ? null
                    : $exception->getMessage();

                return response()->json([
                    'error' => $message ?: ('เกิดข้อผิดพลาด (HTTP ' . $status . ')'),
                ], $status);
            }

            if (! app()->environment(['local', 'testing']) && in_array($response->getStatusCode(), [500, 503, 404, 403])) {
                return Inertia::render('errorPage', ['status' => $response->getStatusCode()])
                    ->toResponse($request)
                    ->setStatusCode($response->getStatusCode());
            }

            if ($response->getStatusCode() === 419) {
                return back()->with([
                    'message' => 'หน้านี้หมดอายุแล้ว กรุณาลองใหม่อีกครั้ง',
                ]);
            }

            return $response;
        });
    })->create();
