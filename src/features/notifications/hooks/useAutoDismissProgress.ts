"use client";

import { useEffect, useState } from "react";

/** Manage visual auto-dismiss progress bar state and trigger onDismiss when countdown reaches 0. */
export function useAutoDismissProgress(
  id: string,
  autoDismissSec: number,
  onDismiss: (id: string) => void
) {
  const [progress, setProgress] = useState(100);

  useEffect(() => {
    setProgress(100);
    if (!autoDismissSec || autoDismissSec <= 0) return;

    const intervalMs = 100;
    const totalMs = autoDismissSec * 1000;
    const step = (intervalMs / totalMs) * 100;

    const timer = setInterval(() => {
      setProgress((prev) => {
        if (prev <= step) {
          clearInterval(timer);
          return 0;
        }
        return prev - step;
      });
    }, intervalMs);

    return () => clearInterval(timer);
  }, [id, autoDismissSec]);

  useEffect(() => {
    if (autoDismissSec > 0 && progress === 0) {
      onDismiss(id);
    }
  }, [autoDismissSec, progress, id, onDismiss]);

  return progress;
}
