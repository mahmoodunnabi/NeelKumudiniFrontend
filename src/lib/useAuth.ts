import { useCallback, useEffect, useState } from "react";
import { currentUser, signOut } from "./auth";

/** The signed-in email (or null), kept in step across tabs, including after a password reset signs everyone out. */
export function useAuth() {
  const [user, setUser] = useState<string | null>(currentUser);
  const refresh = useCallback(() => setUser(currentUser()), []);
  useEffect(() => {
    const on = (e: StorageEvent) => { if (e.key === null || e.key.startsWith("nk.session") || e.key.startsWith("nk.accounts")) refresh(); };
    window.addEventListener("storage", on);
    return () => window.removeEventListener("storage", on);
  }, [refresh]);
  return { user, refresh, signOut: () => { signOut(); refresh(); } };
}
