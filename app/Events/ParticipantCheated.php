<?php

namespace App\Events;

use Illuminate\Broadcasting\InteractsWithSockets;
use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcastNow;
use Illuminate\Foundation\Events\Dispatchable;

class ParticipantCheated implements ShouldBroadcastNow
{
    use Dispatchable, InteractsWithSockets;

    public $participant;
    public $examId;
    public $cheat_type;

    public function __construct($examId, $participant, $cheat_type)
    {
        $this->examId = $examId;
        $this->participant = $participant;
        $this->cheat_type = $cheat_type;
    }

    public function broadcastOn()
    {
        return new PrivateChannel('exam.' . $this->examId);
    }

    public function broadcastAs()
    {
        return "ParticipantCheated";
    }
}
