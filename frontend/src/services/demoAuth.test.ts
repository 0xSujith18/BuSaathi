import { describe, expect, it } from "vitest";
import { DEMO_ACCOUNTS, DEMO_PASSWORD, demoAuth } from "./demoAuth";

describe("public demo authentication", () => {
  it("authenticates the seeded sample accounts without persisted registrations", async () => {
    const account = DEMO_ACCOUNTS[0];
    const result = await demoAuth.login(account.identifier, DEMO_PASSWORD);

    expect(result.user.role).toBe("STUDENT");
    await expect(demoAuth.me(result.token)).resolves.toEqual(result.user);
  });

  it("rejects account creation instead of storing a password in browser storage", async () => {
    await expect(
      demoAuth.register({
        name: "Sample User",
        email: "sample@example.test",
        registerNumber: "SAMPLE001",
        department: "CSE",
        year: 1,
        phone: "9000000000",
        password: "Example123",
      }),
    ).rejects.toMatchObject({ status: 403 });
  });
});
