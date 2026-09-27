import { query } from "./_generated/server";
import { v } from "convex/values";
import { auth } from "./auth";
import { getAuthUserId } from "@convex-dev/auth/server";

/** Whether Google OAuth is configured on this deployment (for showing the button). */
export const authMeta = query({
  args: {},
  handler: async (ctx) => {
    const google = !!(
      process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET
    );
    // Anonymous sign-in can only be confirmed once the identity exists.
    const userId = await getAuthUserId(ctx);
    const user = userId ? await ctx.db.get(userId) : null;
    return {
      google,
      signedIn: !!user,
      isAnonymous: user?.isAnonymous ?? false,
    };
  },
});
