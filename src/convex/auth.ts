// THIS FILE IS READ ONLY unless adding a new auth provider per vly auth docs.
// NovaNexus V2.26 adds Google OAuth alongside the existing providers.

import { convexAuth } from "@convex-dev/auth/server";
import { Anonymous } from "@convex-dev/auth/providers/Anonymous";
import Google from "@auth/core/providers/google";
import { emailOtp } from "./auth/emailOtp";

export const { auth, signIn, signOut, store, isAuthenticated } = convexAuth({
  providers: [Google, emailOtp, Anonymous],
});
