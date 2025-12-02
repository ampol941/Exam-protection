<?php

namespace App\Events;

use Illuminate\Broadcasting\Channel;
use Illuminate\Broadcasting\InteractsWithSockets;
use Illuminate\Broadcasting\PresenceChannel;
use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcast;
use Illuminate\Foundation\Events\Dispatchable;
use Illuminate\Queue\SerializesModels;

class ParticipantCheated implements ShouldBroadcast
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
