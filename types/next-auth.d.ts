import { DefaultSession } from "next-auth";

declare module "next-auth" {
  interface Session {
    user: {
      orgId: string;
    } & DefaultSession["user"];
  }

  interface User {
    orgId: string;
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    orgId: string;
  }
}
