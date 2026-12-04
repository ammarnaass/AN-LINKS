import { after } from "next/server";

/**
 * Schedules async work via Next.js `after()` inside a request scope so serverless
 * runtimes stay alive until completion, falling back to awaited execution outside Next.js.
 */
export async function runInBackground(task: () => Promise<unknown>): Promise<void> {
  const safeRun = async () => {
    try {
      await task();
    } catch (error) {
      console.error("[BackgroundTask] failed:", error);
    }
  };

  try {
    if (typeof after !== "function") {
      await safeRun();
      return;
    }
    after(safeRun);
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (!message.includes("outside a request scope") && !message.includes("E468")) {
      console.error("[BackgroundTask] after() scheduling error:", error);
    }
    await safeRun();
  }
}
