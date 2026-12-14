import { supabase } from "@/integrations/supabase/client";

/** Permanently deletes the signed-in account (server side), then clears this device. */
export async function deleteMyAccount(): Promise<void> {
  const { data, error } = await supabase.functions.invoke("delete-account", { body: { confirm: "DELETE" } });
  if (error || !data?.deleted) {
    let message = "We couldn't delete your account. Please try again.";
    try {
      const detail = await (error as { context?: Response })?.context?.json?.();
      if (detail?.error) message = detail.error;
    } catch { /* keep default */ }
    throw new Error(message);
  }
  await supabase.auth.signOut().catch(() => undefined);
  try {
    for (const key of Object.keys(localStorage)) {
      if (key.startsWith("kquest") || key.startsWith("sb-")) localStorage.removeItem(key);
    }
    sessionStorage.clear();
  } catch { /* private mode */ }
}
