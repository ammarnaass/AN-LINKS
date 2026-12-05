"use client";

import { useEffect, useState } from "react";

export type UsernameAvailabilityStatus =
  | "idle"
  | "checking"
  | "available"
  | "taken"
  | "error";

export interface UsernameAvailabilityState {
  status: UsernameAvailabilityStatus;
  reason?: string;
}

/**
 * Debounced live username availability check against `/api/auth/check-username`.
 */
export function useUsernameAvailability(
  rawUsername: string,
  formatError: string | null
): UsernameAvailabilityState {
  const clean = rawUsername.trim().toLowerCase();
  const [state, setState] = useState<UsernameAvailabilityState>({ status: "idle" });

  useEffect(() => {
    if (!clean || formatError) {
      setState({ status: "idle" });
      return;
    }

    const controller = new AbortController();
    setState({ status: "checking" });

    const timer = setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/auth/check-username?username=${encodeURIComponent(clean)}`,
          { signal: controller.signal, cache: "no-store" }
        );
        const data = await res.json().catch(() => null);
        if (controller.signal.aborted) return;
        if (res.ok && data && typeof data.available === "boolean") {
          setState(
            data.available
              ? { status: "available" }
              : { status: "taken", reason: data.reason }
          );
        } else {
          setState({ status: "error" });
        }
      } catch {
        if (!controller.signal.aborted) {
          setState({ status: "error" });
        }
      }
    }, 350);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [clean, formatError]);

  return state;
}
