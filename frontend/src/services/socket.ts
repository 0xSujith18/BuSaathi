import { io, type Socket } from "socket.io-client";
import { getToken } from "./api";
import { DEMO_MODE } from "./auth";

const SOCKET_URL = import.meta.env.VITE_API_URL || undefined;

let socketInstance: Socket | null = null;
let currentToken: string | null = null;

export function getSocket(): Socket | null {
  if (DEMO_MODE) return null;
  const token = getToken();
  if (!token) return null;

  if (socketInstance && currentToken === token) {
    return socketInstance;
  }

  if (socketInstance) {
    socketInstance.disconnect();
    socketInstance = null;
  }

  currentToken = token;
  socketInstance = io(SOCKET_URL, {
    auth: { token },
    transports: ["websocket", "polling"],
    reconnection: true,
    reconnectionDelay: 1500,
    reconnectionDelayMax: 10000,
  });

  return socketInstance;
}

export function disconnectSocket(): void {
  if (socketInstance) {
    socketInstance.disconnect();
    socketInstance = null;
  }
  currentToken = null;
}
