"use client";

import { useEffect, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

export default function RefreshLogout() {
  const router = useRouter();
  const pathname = usePathname();
  const hasLoggedOut = useRef(false);

  useEffect(() => {
    if (pathname === "/login") return;

    const navigation = performance.getEntriesByType(
      "navigation"
    )[0] as PerformanceNavigationTiming | undefined;

    if (navigation?.type === "reload" && !hasLoggedOut.current) {
      hasLoggedOut.current = true;

      const logout = async () => {
        try {
          await supabase.auth.signOut();
        } finally {
          router.replace("/login");
          router.refresh();
        }
      };

      void logout();
    }
  }, [pathname, router]);

  return null;
}