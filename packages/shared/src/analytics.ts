import { supabase } from "./supabase";

export type AppName = "patient" | "doctor" | "admin";

/**
 * Pseudonymous research event. The database drops it unless the user opted in, and stores a
 * salted hash instead of the user ID. Never put names, phone numbers, tag IDs or medical values in props.
 */
export async function track(app: AppName, name: string, props: Record<string, string | number | boolean> = {}) {
  try {
    await supabase().rpc("track", { p_name: name, p_app: app, p_props: props });
  } catch {
    /* analytics must never break the app */
  }
}
