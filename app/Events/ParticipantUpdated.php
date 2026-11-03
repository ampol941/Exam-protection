<?php

namespace App\Events;

use Illuminate\Broadcasting\InteractsWithSockets;
use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcastNow;
use Illuminate\Foundation\Events\Dispatchable;

class ParticipantUpdated implements ShouldBroadcastNow
{
    use Dispatchable, InteractsWithSockets;

    public $participant;
    public $examId;

    public function __construct($examId, $participant)
    {
        $this->examId = $examId;
        $this->participant = $participant;
    }

    public function broadcastOn()
    {
        return new PrivateChannel('exam.' . $this->examId);
    }

    public function broadcastAs()
    {
        return "ParticipantUpdated";
    }
}
