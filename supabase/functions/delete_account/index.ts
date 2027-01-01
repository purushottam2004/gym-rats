// Deletes the signed-in account and its data in every Forge app. The password is
// asked again so an unlocked phone or a copied token is not enough.
import "@supabase/functions-js/edge-runtime.d.ts";
import { withSupabase } from "@supabase/server";
import { createClient } from "@supabase/supabase-js";

import { deleteAccount, type AccountStore } from "./deleteAccount.ts";

function reply(body: Record<string, unknown>, status = 200): Response {
  return Response.json(body, { status });
}

export default {
  fetch: withSupabase({ auth: "user" }, async (req, ctx) => {
    if (req.method !== "POST") return reply({ error: "POST only" }, 405);

    const userId = ctx.userClaims?.id;
    const email = ctx.userClaims?.email;
    if (!userId || !email) return reply({ error: "Sign in first" }, 401);

    const body = await req.json().catch(() => null);
    const password = typeof body?.password === "string" ? body.password : "";
    if (!password) return reply({ error: "Enter your password" }, 400);

    const admin = ctx.supabaseAdmin;
    const store: AccountStore = {
      async checkPassword() {
        const client = createClient(
          Deno.env.get("SUPABASE_URL")!,
          req.headers.get("apikey") ?? "",
          { auth: { persistSession: false, autoRefreshToken: false } },
        );
        const { error } = await client.auth.signInWithPassword({ email, password });
        return !error;
      },
      async files() {
        const { data, error } = await admin.rpc("account_storage_objects", { p_user: userId });
        if (error) throw new Error(error.message);
        return (data ?? []) as { bucket_id: string; name: string }[];
      },
      async removeFiles(bucket, names) {
        const { error } = await admin.storage.from(bucket).remove(names);
        if (error) throw new Error(error.message);
      },
      async deleteData() {
        const { error } = await admin.rpc("account_delete_data", { p_user: userId });
        if (error) throw new Error(error.message);
      },
    };

    try {
      if (!(await deleteAccount(store))) return reply({ error: "That password is not right" }, 403);
    } catch (err) {
      console.error(err);
      return reply({ error: "Could not delete the account. Try again." }, 500);
    }
    return reply({ deleted: true });
  }),
};
