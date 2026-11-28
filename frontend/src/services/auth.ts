import { request } from "./api";
import { demoAuth } from "./demoAuth";
import type { AuthResult, RegisterInput, User } from "@/types";

export const DEMO_MODE = import.meta.env.VITE_DEMO_MODE === "true";

export const authApi = {
  login: (identifier: string, password: string): Promise<AuthResult> =>
    DEMO_MODE ? demoAuth.login(identifier, password) : request("/api/auth/login", { method: "POST", body: { identifier, password } }),
  register: (input: RegisterInput): Promise<AuthResult> =>
    DEMO_MODE ? demoAuth.register(input) : request("/api/auth/register", { method: "POST", body: input }),
  me: async (token: string): Promise<User> =>
    DEMO_MODE ? demoAuth.me(token) : (await request<{ user: User }>("/api/auth/me")).user,
  forgotPassword: async (email: string): Promise<void> => {
    if (!DEMO_MODE) await request("/api/auth/forgot-password", { method: "POST", body: { email } });
  },
  resetPassword: async (token: string, password: string): Promise<void> => {
    if (!DEMO_MODE) await request("/api/auth/reset-password", { method: "POST", body: { token, password } });
  },
};
