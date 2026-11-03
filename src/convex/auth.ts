// THIS FILE IS READ ONLY unless adding a new auth provider per vly auth docs.
// NovaNexus V2.26 adds Google OAuth alongside the existing providers.

import { convexAuth } from "@convex-dev/auth/server";
import { Anonymous } from "@convex-dev/auth/providers/Anonymous";
import Google from "@auth/core/providers/google";
import { emailOtp } from "./auth/emailOtp";

function siteOrigin() {
  return (process.env.SITE_URL ?? "").replace(/\/+$/, "");
}

export const { auth, signIn, signOut, store, isAuthenticated } = convexAuth({
  providers: [Google, emailOtp, Anonymous],
  callbacks: {
    /**
     * Where the OAuth round-trip lands after the provider calls us back.
     *
     * The default resolves everything against SITE_URL, which is the Convex
     * HTTP-actions host — so signing in with Google dumped people on
     * `…convex.site/workspace` ("No matching routes found") instead of the app.
     * The frontend passes its own origin as an absolute `redirectTo` (the value
     * travels in a cookie signed by Convex Auth, so it can't be tampered with),
     * and we honour it. Relative paths still resolve against SITE_URL.
     */
    async redirect({ redirectTo }) {
      if (redirectTo.startsWith("/") && !redirectTo.startsWith("//")) {
        return `${siteOrigin()}${redirectTo}`;
      }
      try {
        const url = new URL(redirectTo);
        if (url.protocol === "https:" || url.hostname === "localhost") {
          return url.toString();
        }
      } catch {
        // Not an absolute URL — fall back to the configured site below.
      }
      return siteOrigin();
    },
  },
});
