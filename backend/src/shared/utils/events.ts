import { EventEmitter } from "node:events";

/** Lightweight internal event bus used to bridge REST/job updates to Socket.IO. */
export interface AppEventMap {
  "trip:started": unknown;
  "trip:location": unknown;
  "trip:status": unknown;
  "trip:completed": unknown;
  "pickup:created": { busId: string; studentId: string; request: unknown };
  "pickup:updated": { busId: string; studentId: string; request: unknown };
  "announcement:created": { busId: string; driverId: string; announcement: unknown };
  "notification:created": { userId: string; notification: unknown; unreadCount: number };
}

class TypedEventBus {
  private readonly emitter = new EventEmitter();

  emit<K extends keyof AppEventMap>(event: K, payload: AppEventMap[K]): void {
    this.emitter.emit(event, payload);
  }

  on<K extends keyof AppEventMap>(event: K, listener: (payload: AppEventMap[K]) => void): void {
    this.emitter.on(event, listener);
  }

  off<K extends keyof AppEventMap>(event: K, listener: (payload: AppEventMap[K]) => void): void {
    this.emitter.off(event, listener);
  }
}

export const appEvents = new TypedEventBus();
