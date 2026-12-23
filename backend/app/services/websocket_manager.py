from fastapi import WebSocket


class ConnectionManager:
    """Tracks connected browser tabs and broadcasts equipment updates to all of them."""

    def __init__(self) -> None:
        self.active_connections: list[WebSocket] = []

    async def connect(self, websocket: WebSocket) -> None:
        await websocket.accept()
        self.active_connections.append(websocket)
        await websocket.send_json(
            {"type": "connection:ready", "clientCount": len(self.active_connections)}
        )
        await self.broadcast(
            {"type": "presence:count", "clientCount": len(self.active_connections)}
        )

    def disconnect(self, websocket: WebSocket) -> None:
        if websocket in self.active_connections:
            self.active_connections.remove(websocket)

    async def broadcast_presence(self) -> None:
        await self.broadcast(
            {"type": "presence:count", "clientCount": len(self.active_connections)}
        )

    async def broadcast(self, message: dict) -> None:
        # Remove dead connections safely instead of failing the whole broadcast
        disconnected: list[WebSocket] = []
        for connection in list(self.active_connections):
            try:
                await connection.send_json(message)
            except Exception:
                disconnected.append(connection)

        for connection in disconnected:
            self.disconnect(connection)


manager = ConnectionManager()
