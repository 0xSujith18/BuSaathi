import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { authApi } from "@/services/auth";
import { clearToken, getToken, setToken } from "@/services/api";
import { disconnectSocket } from "@/services/socket";
import type { RegisterInput, User } from "@/types";

interface AuthCtx {
  user: User | null;
  loading: boolean;
  login: (identifier: string, password: string, remember: boolean) => Promise<User>;
  register: (input: RegisterInput) => Promise<User>;
  logout: () => void;
}
const Ctx = createContext<AuthCtx | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(() => !!getToken());

  useEffect(() => {
    const token = getToken();
    if (!token) return;
    authApi.me(token).then(setUser).catch(() => clearToken()).finally(() => setLoading(false));
  }, []);

  const login = useCallback(async (identifier: string, password: string, remember: boolean) => {
    const r = await authApi.login(identifier, password);
    setToken(r.token, remember);
    setUser(r.user);
    return r.user;
  }, []);

  const register = useCallback(async (input: RegisterInput) => {
    const r = await authApi.register(input);
    setToken(r.token, true);
    setUser(r.user);
    return r.user;
  }, []);

  const logout = useCallback(() => { disconnectSocket(); clearToken(); setUser(null); }, []);

  const value = useMemo(() => ({ user, loading, login, register, logout }), [user, loading, login, register, logout]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useAuth = () => {
  const c = useContext(Ctx);
  if (!c) throw new Error("useAuth must be used inside AuthProvider");
  return c;
};
