import { getAdminSessionFromReq, isOnlyAuthorizedAdminSession } from '../utils/adminAuth.js';

const parseCookieHeader = (header = '') => {
    const out = {};
    String(header || '').split(';').forEach((part) => {
        const idx = part.indexOf('=');
        if (idx <= 0) return;
        const key = part.slice(0, idx).trim();
        const raw = part.slice(idx + 1).trim();
        if (!key) return;
        try {
            out[key] = decodeURIComponent(raw);
        } catch {
            out[key] = raw;
        }
    });
    return out;
};

const isAuthorizedAdminSocket = (socket) => {
    const cookies = parseCookieHeader(socket?.handshake?.headers?.cookie || '');
    const pseudoReq = {
        cookies,
        headers: socket?.handshake?.headers || {},
    };
    const session = getAdminSessionFromReq(pseudoReq);
    return isOnlyAuthorizedAdminSession(session);
};

const sendMessageAdmin = (io) => {
    io.on('connection', (socket) => {
        if (isAuthorizedAdminSocket(socket)) {
            socket.join('admin');
        }
        socket.on('admin:subscribe', (ack) => {
            if (isAuthorizedAdminSocket(socket)) {
                socket.join('admin');
                if (typeof ack === 'function') ack({ ok: true });
            } else if (typeof ack === 'function') {
                ack({ ok: false });
            }
        });
        socket.on('notification:subscribe', (payload) => {
            const userKey = String(payload?.userKey || '').trim().slice(0, 64);
            if (userKey && userKey !== 'guest') {
                socket.join(`user:${userKey}`);
            }
        });
        socket.on('aviator:subscribe', () => {
            socket.join('aviator');
        });
        socket.on('data-server_2', (msg) => {
            io.emit('data-server_2', msg);
        });
        socket.on('data-server-5', (msg) => {
            io.emit('data-server-5', msg);
        });
        socket.on('data-server-3', (msg) => {
            io.emit('data-server-3', msg);
        });
    });
};

export default {
    sendMessageAdmin,
};
