export interface ShareNavigatorLike {
  share?: (data: { title?: string; url?: string }) => Promise<void>;
  clipboard?: { writeText?: (text: string) => Promise<void> };
}

/** Attempts native Web Share API then clipboard fallback for a creator's bio URL. */
export async function shareBioProfile(params: {
  url: string;
  title: string;
  navigatorObj?: ShareNavigatorLike;
}): Promise<"shared" | "copied" | "cancelled" | "fallback"> {
  const nav = params.navigatorObj ?? (typeof navigator !== "undefined" ? navigator : undefined);
  if (typeof nav?.share === "function") {
    try {
      await nav.share({ title: params.title, url: params.url });
      return "shared";
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") {
        return "cancelled";
      }
    }
  }
  if (typeof nav?.clipboard?.writeText === "function") {
    try {
      await nav.clipboard.writeText(params.url);
      return "copied";
    } catch {
      return "fallback";
    }
  }
  return "fallback";
}
