import { useCallback, useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { DEMO_MODE } from "@/services/auth";
import { driverApi } from "@/services/driver";
import { getSocket } from "@/services/socket";

export interface GpsState {
  supported: boolean;
  sharing: boolean;
  lastSentAt: Date | null;
  lastAccuracyM: number | null;
  lastCoords: { lat: number; lng: number } | null;
  error: string | null;
  sendPoint: (lat: number, lng: number, accuracy?: number) => Promise<void>;
}

export function useDriverGps(tripId: string | undefined, enabled: boolean): GpsState {
  const qc = useQueryClient();
  const supported = typeof navigator !== "undefined" && "geolocation" in navigator;
  const [sharing, setSharing] = useState(false);
  const [lastSentAt, setLastSentAt] = useState<Date | null>(null);
  const [lastAccuracyM, setLastAccuracyM] = useState<number | null>(null);
  const [lastCoords, setLastCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const lastEmitMs = useRef(0);

  const sendPoint = useCallback(
    async (latitude: number, longitude: number, accuracy = 15) => {
      if (!tripId || DEMO_MODE) return;
      const timestamp = new Date().toISOString();
      const socket = getSocket();

      try {
        if (socket?.connected) {
          let timedOut = false;
          try {
            await new Promise<void>((resolve, reject) => {
              socket.timeout(5000).emit(
                "driver:location:update",
                { tripId, latitude, longitude, accuracy, timestamp },
                (err: Error | null, ack?: { ok: boolean; error?: string }) => {
                  if (err) {
                    timedOut = true;
                    reject(err);
                    return;
                  }
                  if (ack?.ok) resolve();
                  else reject(new Error(ack?.error ?? "Location update rejected"));
                },
              );
            });
          } catch (socketErr) {
            if (!timedOut) throw socketErr;
            await driverApi.submitLocation(tripId, { latitude, longitude, accuracy, timestamp });
          }
        } else {
          await driverApi.submitLocation(tripId, { latitude, longitude, accuracy, timestamp });
        }
        setLastSentAt(new Date());
        setLastAccuracyM(Math.round(accuracy));
        setLastCoords({ lat: latitude, lng: longitude });
        setError(null);
        void qc.invalidateQueries({ queryKey: ["driver", "active-trip"] });
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to send GPS position.");
      }
    },
    [tripId, qc],
  );

  useEffect(() => {
    if (!tripId || !enabled || DEMO_MODE || !supported) {
      setSharing(false);
      return;
    }

    setSharing(true);
    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        const now = Date.now();
        if (now - lastEmitMs.current < 4000) return;
        lastEmitMs.current = now;
        void sendPoint(pos.coords.latitude, pos.coords.longitude, pos.coords.accuracy);
      },
      (geoErr) => {
        setError(geoErr.message || "Unable to read smartphone GPS location.");
      },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 15000 },
    );

    return () => {
      navigator.geolocation.clearWatch(watchId);
      setSharing(false);
    };
  }, [tripId, enabled, supported, sendPoint]);

  return { supported, sharing, lastSentAt, lastAccuracyM, lastCoords, error, sendPoint };
}
