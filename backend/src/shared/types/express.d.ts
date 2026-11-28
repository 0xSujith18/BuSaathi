import type { PublicUser } from "../../modules/users/users.service";

declare global {
  namespace Express {
    interface Request {
      user?: PublicUser;
    }
  }
}

export {};
