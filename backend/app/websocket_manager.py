from __future__ import annotations
import asyncio
from typing import List, Dict
from fastapi import WebSocket
from . import traffic_simulator

class ConnectionManager:
    """Manage active WebSocket connections and broadcast updates."""

    def __init__(self) -> None:
        self.active_connections: List[WebSocket] = []
        self.simulator_task: asyncio.Task | None = None
        self.simulator = traffic_simulator.TrafficSimulator()

    async def connect(self, websocket: WebSocket) -> None:
        await websocket.accept()
        self.active_connections.append(websocket)
        # Start the simulator task if it isn't already running
        if self.simulator_task is None or self.simulator_task.done():
            self.simulator_task = asyncio.create_task(self._run_simulator())

    def disconnect(self, websocket: WebSocket) -> None:
        if websocket in self.active_connections:
            self.active_connections.remove(websocket)
        # Stop simulator if no connections remain
        if not self.active_connections and self.simulator_task:
            self.simulator.stop()
            self.simulator_task.cancel()
            self.simulator_task = None

    async def _run_simulator(self) -> None:
        async def send_callable(message: Dict) -> None:
            # Broadcast message to all connected clients
            to_remove: List[WebSocket] = []
            for ws in list(self.active_connections):
                try:
                    await ws.send_json(message)
                except Exception:
                    to_remove.append(ws)
            # Remove broken connections
            for ws in to_remove:
                self.disconnect(ws)
        try:
            await self.simulator.run(send_callable)  # This call runs until stopped
        except asyncio.CancelledError:
            pass

manager = ConnectionManager()
