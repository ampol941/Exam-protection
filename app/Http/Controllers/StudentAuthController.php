<?php

namespace App\Http\Controllers;

use App\Models\Classroom;
use App\Models\Student;
use App\Support\InAppBrowser;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Validation\Rules\Password;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;

/**
 * สมัครและล็อกอินบัญชีนักเรียน (guard: student_account)
 */
class StudentAuthController extends Controller
{
    private const MAX_ATTEMPTS = 5;
    private const LOCKOUT_SECONDS = 180;

    public function showLogin()
    {
        return Inertia::render('student/login');
    }

    public function showRegister()
    {
        return Inertia::render('student/register', [
            'classrooms' => Classroom::options(),
        ]);
    }

    public function register(Request $request)
    {
        $this->refuseInAppBrowser($request, 'student_number');

        // รายชื่อที่ผู้ดูแลนำเข้าไว้ (ยังไม่มีรหัสผ่าน): ยืนยันด้วยชื่อ-นามสกุลแล้วตั้งรหัสผ่าน
        $imported = Student::where('student_number', (string) $request->input('student_number'))->whereNull('password')->first();
        if ($imported) {
            return $this->claimImported($request, $imported);
        }

        $validated = $request->validate([
            'student_number' => ['required', 'regex:/^[0-9]{11,20}$/', 'unique:students,student_number'],
            'first_name' => ['required', 'string', 'max:100', 'regex:/^[^0-9]+$/u'],
            'last_name' => ['required', 'string', 'max:100', 'regex:/^[^0-9]+$/u'],
            'classroom_id' => ['required', 'integer', 'exists:classrooms,id'],
            'password' => ['required', 'confirmed', Password::min(8)],
        ], [
            'student_number.regex' => 'เลขประจำตัวต้องเป็นตัวเลข 11 ถึง 20 หลัก',
            'student_number.unique' => 'เลขประจำตัวนี้สมัครแล้ว ถ้าไม่ใช่คุณ กรุณาแจ้งครู',
            'first_name.regex' => 'ชื่อต้องไม่มีตัวเลข',
            'last_name.regex' => 'นามสกุลต้องไม่มีตัวเลข',
            'classroom_id.required' => 'กรุณาเลือกชั้นเรียน',
            'classroom_id.exists' => 'ไม่พบชั้นเรียนนี้',
            'password.confirmed' => 'รหัสผ่านทั้งสองช่องไม่ตรงกัน',
            'password.min' => 'รหัสผ่านต้องยาวอย่างน้อย 8 ตัวอักษร',
        ]);

        $student = Student::create([
            ...$validated,
            'first_name' => trim($validated['first_name']),
            'last_name' => trim($validated['last_name']),
        ]);

        Auth::guard('student_account')->login($student);
        $request->session()->regenerate();

        return redirect()->intended(route('student.dashboard'));
    }

    /**
     * นักเรียนที่ถูกนำเข้าจากไฟล์ตั้งรหัสผ่านครั้งแรก ชั้นเรียนใช้ตามไฟล์ ไม่ใช่ที่เลือกในฟอร์ม
     */
    private function claimImported(Request $request, Student $student)
    {
        $validated = $request->validate([
            'first_name' => ['required', 'string', 'max:100'],
            'last_name' => ['required', 'string', 'max:100'],
            'password' => ['required', 'confirmed', Password::min(8)],
        ], [
            'password.confirmed' => 'รหัสผ่านทั้งสองช่องไม่ตรงกัน',
            'password.min' => 'รหัสผ่านต้องยาวอย่างน้อย 8 ตัวอักษร',
        ]);

        $same = fn (string $a, string $b) => self::comparableName($a) === self::comparableName($b);
        if (! $same($validated['first_name'], $student->first_name) || ! $same($validated['last_name'], $student->last_name)) {
            throw ValidationException::withMessages([
                'first_name' => 'ชื่อ-นามสกุลไม่ตรงกับรายชื่อที่วิทยาลัยนำเข้าไว้ กรุณาพิมพ์ให้ตรง หรือติดต่อครู',
            ]);
        }

        // อัปเดตเฉพาะเมื่อยังไม่มีรหัสผ่าน กันกดพร้อมกันสองเครื่อง
        $claimed = Student::whereKey($student->id)->whereNull('password')
            ->update(['password' => \Illuminate\Support\Facades\Hash::make($validated['password'])]);
        if (! $claimed) {
            throw ValidationException::withMessages(['student_number' => 'บัญชีนี้ตั้งรหัสผ่านแล้ว ให้เข้าสู่ระบบ']);
        }

        Auth::guard('student_account')->login($student->fresh());
        $request->session()->regenerate();

        return redirect()->intended(route('student.dashboard'))->with('success', 'ตั้งรหัสผ่านแล้ว ยินดีต้อนรับ');
    }

    /**
     * เทียบชื่อโดยไม่สนช่องว่าง ตัวพิมพ์ และคำนำหน้า (นาย นางสาว ...)
     */
    private static function comparableName(string $name): string
    {
        $name = preg_replace('/^(?:นางสาว|นาง|นาย|น\.ส\.|ด\.ช\.|ด\.ญ\.|เด็กชาย|เด็กหญิง)\s*/u', '', trim($name));

        return mb_strtolower(preg_replace('/\s+/u', '', $name));
    }

    public function login(Request $request)
    {
        $this->refuseInAppBrowser($request, 'student_number');

        $credentials = $request->validate([
            'student_number' => ['required', 'string'],
            'password' => ['required', 'string'],
        ]);

        $key = 'student-login:'.$credentials['student_number'].'|'.$request->ip();

        if (RateLimiter::tooManyAttempts($key, self::MAX_ATTEMPTS)) {
            throw ValidationException::withMessages([
                'password' => 'ใส่รหัสผ่านผิดหลายครั้ง กรุณารอ '.RateLimiter::availableIn($key).' วินาที',
            ]);
        }

        if (! Auth::guard('student_account')->attempt($credentials)) {
            RateLimiter::hit($key, self::LOCKOUT_SECONDS);

            if (Student::where('student_number', $credentials['student_number'])->whereNull('password')->exists()) {
                throw ValidationException::withMessages([
                    'password' => 'เลขประจำตัวนี้ยังไม่ได้ตั้งรหัสผ่าน ให้กด "สมัครสมาชิก" แล้วกรอกชื่อ-นามสกุลเพื่อตั้งรหัสผ่านครั้งแรก',
                ]);
            }

            throw ValidationException::withMessages([
                'password' => 'เลขประจำตัวหรือรหัสผ่านไม่ถูกต้อง',
            ]);
        }

        RateLimiter::clear($key);
        $request->session()->regenerate();

        return redirect()->intended(route('student.dashboard'));
    }

    public function logout(Request $request)
    {
        Auth::guard('student')->logout();
        Auth::guard('student_account')->logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return redirect()->route('student.login');
    }

    /**
     * เปิดผ่าน Messenger / LINE: เซสชันจะติดอยู่ในแอปนั้น ต้องเปิดในเบราว์เซอร์จริง
     */
    private function refuseInAppBrowser(Request $request, string $field): void
    {
        if (InAppBrowser::detect($request->userAgent())) {
            throw ValidationException::withMessages([$field => InAppBrowser::MESSAGE]);
        }
    }
}
