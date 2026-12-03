import type { DefaultSession, DefaultUser } from "next-auth";
import type { DefaultJWT } from "next-auth/jwt";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      username: string;
      role: "ADMIN" | "USER" | string;
      sessionToken?: string;
      requires2fa?: boolean;
    } & DefaultSession["user"];
  }

  interface User extends DefaultUser {
    id: string;
    username: string;
    role: "ADMIN" | "USER" | string;
    rememberMe?: boolean;
  }
}

declare module "next-auth/jwt" {
  interface JWT extends DefaultJWT {
    id?: string;
    username?: string;
    role?: "ADMIN" | "USER" | string;
    sessionToken?: string;
    requires2fa?: boolean;
    revoked?: boolean;
    rememberExpiresAt?: number;
    rememberMe?: boolean;
    loginAtMs?: number;
  }
}

