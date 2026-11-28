export type Role = "STUDENT" | "DRIVER" | "ADMIN" | "PARENT";

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
  phone?: string;
  registerNumber?: string;
  department?: string;
  year?: number;
}

export interface RegisterInput {
  name: string; email: string; registerNumber: string; department: string; year: number; phone: string; password: string;
}
export interface AuthResult { token: string; user: User }
export const roleHome = (role: Role) => `/${role.toLowerCase()}`;
