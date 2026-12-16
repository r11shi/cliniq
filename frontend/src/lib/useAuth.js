"use client";

import { useEffect, useState } from "react";
import { auth } from "@/lib/api";

// Current signed-in user (or null for guests). Updates when signing in or out in any component.
export function useAuth() {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const sync = () => setUser(auth.user());
    sync();
    setReady(true);
    window.addEventListener("cliniq-auth", sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("cliniq-auth", sync);
      window.removeEventListener("storage", sync);
    };
  }, []);
  return { user, ready, signOut: auth.clear };
}
