// Deletes the signed-in traveler's account and everything tied to it.
//
// All app tables reference auth.users with ON DELETE CASCADE (profiles, quest
// progress, proofs, journal posts, comments, likes, friendships, groups,
// events, submissions), so deleting the auth user removes those rows. Photos
// live in Storage, which does not cascade, so they are removed first.
//
// Required by App Store Review Guideline 5.1.1(v) for apps that let people
// create an account.

import { createClient } from "npm:@supabase/supabase-js@2";

const BUCKETS = ["quest-proofs", "journal-photos", "quest-submission-photos"];

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

/** Removes every file under `folder`, including nested folders (quest proofs use user/quest/file). */
async function removeFolder(admin: ReturnType<typeof createClient>, bucket: string, folder: string, depth = 0): Promise<number> {
  if (depth > 4) return 0;
  let removed = 0;
  for (let round = 0; round < 100; round += 1) {
    const { data, error } = await admin.storage.from(bucket).list(folder, { limit: 100 });
    if (error) throw new Error(`${bucket}: ${error.message}`);
    if (!data?.length) break;
    // Storage lists sub-folders as entries without an id.
    const files = data.filter((item) => item.id).map((item) => `${folder}/${item.name}`);
    const folders = data.filter((item) => !item.id).map((item) => `${folder}/${item.name}`);
    for (const sub of folders) removed += await removeFolder(admin, bucket, sub, depth + 1);
    if (files.length) {
      const { error: removeError } = await admin.storage.from(bucket).remove(files);
      if (removeError) throw new Error(`${bucket}: ${removeError.message}`);
      removed += files.length;
    }
    if (!files.length || data.length < 100) break;
  }
  return removed;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json(405, { error: "Method not allowed" });

  const authHeader = req.headers.get("Authorization");
  if (!authHeader) return json(401, { error: "Sign in first." });

  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const userClient = createClient(supabaseUrl, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: authHeader } } });
  const { data: { user }, error: userError } = await userClient.auth.getUser();
  if (userError || !user) return json(401, { error: "Your session has expired. Please sign in again." });

  const body = await req.json().catch(() => ({}));
  if (body?.confirm !== "DELETE") return json(400, { error: "Confirmation missing." });

  const admin = createClient(supabaseUrl, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });

  try {
    let photos = 0;
    for (const bucket of BUCKETS) photos += await removeFolder(admin, bucket, user.id);
    const { error: deleteError } = await admin.auth.admin.deleteUser(user.id);
    if (deleteError) throw new Error(deleteError.message);
    return json(200, { deleted: true, photosRemoved: photos });
  } catch (error) {
    console.error("delete-account failed", user.id, error);
    return json(500, { error: "We couldn't delete your account. Please try again or contact us." });
  }
});
