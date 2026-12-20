import { createContext, useContext, useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import { useAuth } from './AuthContext';

const SocketContext = createContext({ socket: null, connected: false, lastEvent: null });

export function SocketProvider({ children }) {
  const { token, user, showToast } = useAuth();
  const [socket, setSocket] = useState(null);
  const [connected, setConnected] = useState(false);
  const [lastEvent, setLastEvent] = useState(null);

  useEffect(() => {
    if (!token || !user) {
      setSocket(null);
      setConnected(false);
      return undefined;
    }

    const s = io('/', {
      auth: { token },
      transports: ['websocket', 'polling'],
      reconnectionAttempts: 10,
      reconnectionDelay: 1500,
    });

    s.on('connect', () => setConnected(true));
    s.on('disconnect', () => setConnected(false));
    s.on('platform:event', (payload) => {
      setLastEvent({ ...payload, _ts: Date.now() });
      if (payload.eventType === 'breach.detected') {
        showToast(`Security alert: ${payload.incidentId} (${String(payload.severity || '').toUpperCase()})`, 'error');
      } else if (payload.eventType === 'erasure.completed') {
        showToast(`Erasure verified & completed (${payload.requestId})`, 'success');
      } else if (payload.eventType === 'consent.updated') {
        showToast(`Consent updated: ${payload.purposeName} -> ${payload.state}`, 'info');
      }
    });

    setSocket(s);
    return () => {
      s.disconnect();
      setConnected(false);
    };
  }, [token, user?.userKey]);

  return (
    <SocketContext.Provider value={{ socket, connected, lastEvent }}>
      {children}
    </SocketContext.Provider>
  );
}

export function useSocket() {
  return useContext(SocketContext);
}
