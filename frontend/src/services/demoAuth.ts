/** Demo-only sample accounts; this client-side check is not production authentication. */
import { ApiError } from "./api";
import type { AuthResult, RegisterInput, User } from "@/types";

export const DEMO_PASSWORD = "Demo@1234";
export const DEMO_ACCOUNTS = [
  { label: "Student", identifier: "student@sece.demo" },
  { label: "Parent", identifier: "parent@sece.demo" },
  { label: "Driver", identifier: "driver@sece.demo" },
  { label: "Admin", identifier: "admin@sece.demo" },
];

type Stored = User & { password: string };
const seed: readonly Stored[] = [
  { id: "demo-student", name: "Demo Student", email: "student@sece.demo", role: "STUDENT", registerNumber: "DEMO0001", department: "CSE", year: 3, phone: "9000000001", password: DEMO_PASSWORD },
  { id: "demo-parent", name: "Demo Parent", email: "parent@sece.demo", role: "PARENT", phone: "9000000003", password: DEMO_PASSWORD },
  { id: "demo-driver", name: "Demo Driver", email: "driver@sece.demo", role: "DRIVER", phone: "9000000002", password: DEMO_PASSWORD },
  { id: "demo-admin", name: "Demo Admin", email: "admin@sece.demo", role: "ADMIN", password: DEMO_PASSWORD },
];

const strip = ({ password: _p, ...user }: Stored): User => user;

export const demoAuth = {
  async login(identifier: string, password: string): Promise<AuthResult> {
    const id = identifier.trim().toLowerCase();
    const u = seed.find((x) => x.email.toLowerCase() === id || x.registerNumber?.toLowerCase() === id);
    if (!u || u.password !== password) throw new ApiError(401, "Email, user ID or password is incorrect.");
    return { token: `demo:${u.id}`, user: strip(u) };
  },
  async register(_input: RegisterInput): Promise<AuthResult> {
    throw new ApiError(403, "Student registration is unavailable in the public demo. Sign in with a sample account instead.");
  },
  async me(token: string): Promise<User> {
    const u = seed.find((x) => `demo:${x.id}` === token);
    if (!u) throw new ApiError(401, "Session expired. Please sign in again.");
    return strip(u);
  },
};
