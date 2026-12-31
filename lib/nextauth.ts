import NextAuth from "next-auth";
import GoogleProvider from "next-auth/providers/google";

export const { handlers, auth, signIn, signOut } = NextAuth({
  providers: [
    GoogleProvider({
      clientId: process.env.AUTH_GOOGLE_ID || "",
      clientSecret: process.env.AUTH_GOOGLE_SECRET || "",
    }),
  ],
  pages: {
    error: "/unauthorized",
  },
  callbacks: {
    // Allow any Google account to establish a session so unregistered users can
    // self-onboard a new app on /unauthorized. All data/admin routes enforce
    // resolveClientForEmail(session?.user?.email) on every request.
    async signIn({ profile }) {
      return Boolean(profile?.email);
    },
  },
  secret: process.env.NEXTAUTH_SECRET || process.env.AUTH_SECRET,
});
