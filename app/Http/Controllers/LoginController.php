<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;

class LoginController extends Controller
{
    public function student(Request $request) {
        $student_id = $request->input('student_id');
        $password = $request->input('birthday');
    }

    public function teacher() {

    }
}
