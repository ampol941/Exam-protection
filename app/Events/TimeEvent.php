<?php

namespace App\Events;

use Illuminate\Broadcasting\Channel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcast;

class TimeEvent implements ShouldBroadcast
{
    public $time;

    public function __construct()
    {
        $this->time = now()->toTimeString();
    }

    public function broadcastOn()
    {
        return new Channel('time');
    }
}
