import Echo from "@/lib/echo";
import { useEffect, useState } from "react";

export default function Demo() {

    const [onlineUsers, setOnlineUsers] = useState([]);

    function addUser(user) {
        setOnlineUsers(prev => [...prev, user]);
    }

    function removeUser(user) {
        setOnlineUsers(prev =>
            prev.filter(u => u.id !== user.id)
        );
    }

    useEffect(() => {
        Echo.join("online")
            .here(users => setOnlineUsers(users))
            .joining(user => addUser(user))
            .leaving(user => removeUser(user));
    }, []);

    return (
        <div>
            <h1>Online Users</h1>

            {onlineUsers.map(u => (
                <div key={u.id}>
                    {u.name} (ID: {u.id})
                </div>
            ))}
        </div>
    );
}
