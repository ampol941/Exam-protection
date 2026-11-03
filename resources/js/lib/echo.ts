import Echo from 'laravel-echo';
import Pusher from 'pusher-js';

window.Pusher = Pusher;

const isHttps = typeof window !== 'undefined' && window.location.protocol === 'https:';
const currentHost = typeof window !== 'undefined' ? window.location.hostname : 'localhost';

const echo = new Echo({
    broadcaster: 'reverb',
    key: import.meta.env.VITE_REVERB_APP_KEY || 'localkey',
    wsHost: import.meta.env.VITE_REVERB_HOST || currentHost,
    wsPort: import.meta.env.VITE_REVERB_PORT ?? 8080,
    wssPort: isHttps ? 443 : (import.meta.env.VITE_REVERB_PORT ?? 8080),
    forceTLS: isHttps,
    enabledTransports: ['ws', 'wss'],
});

export default echo;
