import { describe, expect, it } from "vitest";
import { DEMO_ACCOUNTS, DEMO_PASSWORD, demoAuth } from "./demoAuth";
import { demoParentData } from "./demoParentData";

const dateInDays = (days: number) => {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
};

describe("parent demo portal", () => {
  it("authenticates the sample parent and links it to the fictional student", async () => {
    const account = DEMO_ACCOUNTS.find((item) => item.label === "Parent");
    if (!account) throw new Error("Parent demo account is missing.");
    const result = await demoAuth.login(account.identifier, DEMO_PASSWORD);

    expect(result.user.role).toBe("PARENT");
    expect(demoParentData.getOverview().student.id).toBe("demo-student");
  });

  it("publishes future absence notices to the driver view and supports cancellation", () => {
    const date = dateInDays(27);
    const notice = demoParentData.createAbsenceNotice(date, "Schedule change");

    expect(demoParentData.listDriverAbsenceNotices(date)).toContainEqual(notice);
    expect(() => demoParentData.createAbsenceNotice(date, "Other")).toThrow("already exists");
    expect(demoParentData.cancelAbsenceNotice(notice.id).status).toBe("CANCELLED");
    expect(demoParentData.listDriverAbsenceNotices(date)).toHaveLength(0);
  });

  it("rejects invalid and past absence dates", () => {
    expect(() => demoParentData.createAbsenceNotice("2025-02-31", "Other")).toThrow("valid absence date");
    expect(() => demoParentData.createAbsenceNotice("2020-01-01", "Other")).toThrow("today or a future date");
  });
});
