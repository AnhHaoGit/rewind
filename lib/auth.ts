import type { NextAuthOptions } from "next-auth";
import GoogleProvider from "next-auth/providers/google";

const ONE_YEAR = 365 * 24 * 60 * 60;

export const authOptions: NextAuthOptions = {
  providers: [
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID ?? "",
      clientSecret: process.env.GOOGLE_CLIENT_SECRET ?? "",
    }),
  ],
  session: { strategy: "jwt", maxAge: ONE_YEAR },
  pages: { signIn: "/", error: "/" },
  callbacks: {
    signIn({ user }) {
      const allowed = (process.env.ALLOWED_EMAILS ?? "")
        .split(",")
        .map((s) => s.trim().toLowerCase())
        .filter(Boolean);
      return !allowed.length || allowed.includes(user.email?.toLowerCase() ?? "");
    },
    session({ session, token }) {
      return { ...session, userId: token.sub };
    },
  },
};
