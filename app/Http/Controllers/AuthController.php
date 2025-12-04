<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;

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

}
