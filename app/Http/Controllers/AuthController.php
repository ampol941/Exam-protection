<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Inertia\Inertia;
use App\Models\User;
use Illuminate\Validation\Rule;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\ValidationException;

class AuthController extends Controller
{
    public function login(Request $request) {
        $credentials = $request->validate([
            'email' => 'required|email|exists:users,email',
            'password' => 'required|string',
        ]);

        if(!auth()->attempt($credentials)){
            return redirect()->back()->withErrors([
                'password' => 'รหัสผ่านไม่ถูกต้อง',
            ]);

        }

        return redirect()->route('forms.index');
    }

    public function logout() {
        auth()->logout();
        return redirect()->route('login');
    }

    public function profile() {
        return Inertia::render('profile');
    }



    public function updateProfile(Request $request)
    {
        $user = $request->user();

        $validated = $request->validate([
            'name' => [
                'required',
                'string',
                Rule::unique('users', 'name')->ignore($user->id),
            ],
            'email' => [
                'required',
                'email',
                Rule::unique('users', 'email')->ignore($user->id),
            ],
        ]);

        $user->update($validated);

        return back()->with('success', 'อัปเดตข้อมูลเรียบร้อย');
    }

    public function changePassword(Request $request)
        {
            $user = $request->user();

            $validated = $request->validate([
                'current_password' => ['required', 'string'],
                'password' => ['required', 'string', 'min:8', 'confirmed'],
            ]);

            if (! Hash::check($validated['current_password'], $user->password)) {
                throw ValidationException::withMessages([
                    'current_password' => ['รหัสผ่านปัจจุบันไม่ถูกต้อง'],
                ]);
            }

            $user->update([
                'password' => Hash::make($validated['password']),
            ]);

            return back()->with('success', 'เปลี่ยนรหัสผ่านเรียบร้อยแล้ว');
        }

}
