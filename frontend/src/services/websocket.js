export function connectEquipmentSocket({ onEvent, onStatusChange, onReconnect }) {
  let socket = null;
  let reconnectTimer = null;
  let closedByUser = false;
  let connectedOnce = false;
  let attempt = 0;

  const getUrl = () => {
    if (import.meta.env.VITE_WS_URL) {
      return import.meta.env.VITE_WS_URL;
    }
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${protocol}//${window.location.host}/ws/equipment`;
  };

  const connect = () => {
    if (closedByUser) return;

    socket = new WebSocket(getUrl());

    socket.onopen = () => {
      attempt = 0;
      onStatusChange('connected');
      if (connectedOnce && onReconnect) {
        onReconnect();
      }
      connectedOnce = true;
    };

    socket.onmessage = (message) => {
      try {
        const event = JSON.parse(message.data);
        if (event && event.type) onEvent(event);
      } catch {
        // Ignore invalid messages
      }
    };

    socket.onclose = () => {
      if (closedByUser) {
        onStatusChange('disconnected');
        return;
      }
      onStatusChange('reconnecting');
      const delay = Math.min(1000 * Math.pow(1.5, attempt), 8000);
      attempt += 1;
      reconnectTimer = setTimeout(connect, delay);
    };

    socket.onerror = () => {
      socket.close();
    };
  };

  connect();

  return () => {
    closedByUser = true;
    if (reconnectTimer) clearTimeout(reconnectTimer);
    if (socket) socket.close();
  };
}
