import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/context/AuthContext";
import { DEMO_MODE } from "@/services/auth";
import { disconnectSocket, getSocket } from "@/services/socket";
import type { VoiceLanguage } from "@/services/driver";

export interface AnnouncedEventPayload {
  announcement: {
    id: string;
    tripId: string;
    pickupRequestId: string;
    stopName?: string;
    studentName?: string;
    language: VoiceLanguage;
    announcementText: string;
    alternateLanguage?: VoiceLanguage;
    alternateText?: string;
    triggerDistanceM: number;
    createdAt: string;
  };
}

export const VOICE_ANNOUNCED_EVENT = "bussaathi:voice-announced";

export function useSocketSync() {
  const { user } = useAuth();
  const qc = useQueryClient();

  useEffect(() => {
    if (DEMO_MODE || !user) {
      disconnectSocket();
      return;
    }

    const socket = getSocket();
    if (!socket) return;

    const refreshTrips = () => {
      void qc.invalidateQueries({ queryKey: ["student", "track"] });
      void qc.invalidateQueries({ queryKey: ["student", "overview"] });
      void qc.invalidateQueries({ queryKey: ["driver", "active-trip"] });
      void qc.invalidateQueries({ queryKey: ["driver", "history"] });
      void qc.invalidateQueries({ queryKey: ["admin", "tracking"] });
      void qc.invalidateQueries({ queryKey: ["admin", "trips"] });
      void qc.invalidateQueries({ queryKey: ["admin", "dashboard"] });
    };

    const refreshRequests = () => {
      void qc.invalidateQueries({ queryKey: ["student", "pickup-requests"] });
      void qc.invalidateQueries({ queryKey: ["driver", "pickup-requests"] });
      void qc.invalidateQueries({ queryKey: ["admin", "dashboard"] });
    };

    const handleAnnounced = (payload: AnnouncedEventPayload) => {
      void qc.invalidateQueries({ queryKey: ["driver", "voice-announcements"] });
      window.dispatchEvent(new CustomEvent(VOICE_ANNOUNCED_EVENT, { detail: payload.announcement }));
    };

    const handleNotification = () => {
      void qc.invalidateQueries({ queryKey: ["student", "notifications"] });
      void qc.invalidateQueries({ queryKey: ["student", "unread-count"] });
    };

    socket.on("connect", refreshTrips);
    socket.on("trip:location:updated", refreshTrips);
    socket.on("trip:eta:updated", refreshTrips);
    socket.on("trip:status:updated", refreshTrips);
    socket.on("pickup:request:created", refreshRequests);
    socket.on("pickup:request:updated", refreshRequests);
    socket.on("pickup:request:announced", handleAnnounced);
    socket.on("notification:created", handleNotification);

    return () => {
      socket.off("connect", refreshTrips);
      socket.off("trip:location:updated", refreshTrips);
      socket.off("trip:eta:updated", refreshTrips);
      socket.off("trip:status:updated", refreshTrips);
      socket.off("pickup:request:created", refreshRequests);
      socket.off("pickup:request:updated", refreshRequests);
      socket.off("pickup:request:announced", handleAnnounced);
      socket.off("notification:created", handleNotification);
    };
  }, [user, qc]);
}
