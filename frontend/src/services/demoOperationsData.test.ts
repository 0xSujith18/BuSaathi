import { describe, expect, it } from "vitest";
import { demoOperationsData } from "./demoOperationsData";

describe("admin demo operations", () => {
  it("creates and assigns a student only to a stop on the bus route", () => {
    const suffix = Date.now();
    const student = demoOperationsData.createStudent({
      name: "Sample Student",
      email: `sample-${suffix}@demo.test`,
      phone: "9000000099",
      registerNumber: `TEST${suffix}`,
      department: "CSE",
      year: 2,
    });

    expect(student.assignment).toBeNull();
    expect(() => demoOperationsData.assignStudent(student.id, {
      busId: "b2",
      routeId: "r-pol",
      stopId: "r-pol-stop-1",
    })).toThrow("route assigned to this bus");

    const assigned = demoOperationsData.assignStudent(student.id, {
      busId: "b2",
      routeId: "r-kin",
      stopId: "r-kin-stop-1",
    });
    expect(assigned.assignment?.stop?.name).toBe("Kinathukadavu Bus Stand");
  });

  it("rejects invalid route coordinates and enforces capacity constraints", () => {
    const route = demoOperationsData.createRoute({ name: `Sample corridor ${Date.now()}` });
    expect(() => demoOperationsData.addStop(route.id, { name: "Invalid stop", latitude: 91, longitude: 77 })).toThrow("valid latitude and longitude");
    expect(demoOperationsData.addStop(route.id, { name: "Valid stop", latitude: 10.8, longitude: 77.0 }).sequence).toBe(1);
    expect(() => demoOperationsData.updateBus("b2", { capacity: 0 })).toThrow("positive whole number");
  });
});
