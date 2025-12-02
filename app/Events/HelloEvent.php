<?php

namespace App\Events;

use Illuminate\Broadcasting\Channel;
use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcast;

class HelloEvent implements ShouldBroadcast
{
    public $msg;
    public $userId;

    public function __construct($userId)
    {
        $this->msg = "สวัสดี user $userId";
        $this->userId = $userId;
    }

    public function broadcastOn()
    {
        return new PrivateChannel('user.' . $this->userId);
    }
}
