import { describe, expect, it } from "vitest";
import { demoStudentData } from "./demoStudentData";

describe("student sample-data interactions", () => {
  it("creates and cancels a pickup request for a route stop", () => {
    const request = demoStudentData.createPickupRequest("r-kin-stop-1");

    expect(request.status).toBe("PENDING");
    expect(request.stop?.name).toBe("Kinathukadavu Bus Stand");
    expect(demoStudentData.listPickupRequests()).toContainEqual(request);
    expect(() => demoStudentData.createPickupRequest("r-kin-stop-1")).toThrow("already have an active request");

    expect(demoStudentData.cancelPickupRequest(request.id).status).toBe("CANCELLED");
    const replacement = demoStudentData.createPickupRequest("r-kin-stop-1");
    expect(replacement.id).not.toBe(request.id);
  });

  it("marks individual and all sample notifications as read", () => {
    const notifications = demoStudentData.listNotifications(1, 50).notifications;
    expect(notifications.length).toBeGreaterThan(0);

    demoStudentData.markNotificationRead(notifications[0].id);
    expect(demoStudentData.unreadCount()).toBe(1);
    demoStudentData.markAllNotificationsRead();
    expect(demoStudentData.unreadCount()).toBe(0);
  });

  it("allows only valid driver status transitions", () => {
    const request = demoStudentData.createPickupRequest("r-kin-stop-4");

    expect(demoStudentData.updateDriverPickupRequest(request.id, "ACKNOWLEDGED").status).toBe("ACKNOWLEDGED");
    expect(demoStudentData.updateDriverPickupRequest(request.id, "ACCEPTED").status).toBe("ACCEPTED");
    expect(demoStudentData.updateDriverPickupRequest(request.id, "COMPLETED").status).toBe("COMPLETED");
    expect(() => demoStudentData.updateDriverPickupRequest(request.id, "REJECTED")).toThrow("cannot be marked");
  });
});
