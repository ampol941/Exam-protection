<?php

namespace App\Http\Controllers;

use App\Models\Room;
use Illuminate\Http\Request;
use Inertia\Inertia;
class RoomController extends Controller
{
    public function index() {
        $rooms = Room::all();
        return Inertia::render('rooms/list', [
            "rooms" => $rooms
        ]);
    }

    public function create() {
        return Inertia::render('rooms/create');
    }

    public function store(Request $request)
    {
        $data = $request->validate([
            'name' => 'required|string|max:255',
        ]);

        $room = Room::create($data);

        return redirect()->route('room.index')->with('success', 'เพิ่มห้องใหม่เรียบร้อยแล้ว');
    }

}
