<?php

namespace App\Events;

use Illuminate\Broadcasting\Channel;
use Illuminate\Broadcasting\InteractsWithSockets;
use Illuminate\Broadcasting\PresenceChannel;
use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcast;
use Illuminate\Foundation\Events\Dispatchable;
use Illuminate\Queue\SerializesModels;

class ParticipantUpdated implements ShouldBroadcast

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
