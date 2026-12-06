"use client";

import { useEffect } from "react";

export function createEscapeKeyListener(onClose: () => void) {
  return (event: KeyboardEvent) => {
    if (event.key === "Escape") {
      onClose();
    }
  };
}

export function useEscapeKey(isOpen: boolean, onClose: () => void) {
  useEffect(() => {
    if (!isOpen || typeof document === "undefined") return;
    const listener = createEscapeKeyListener(onClose);
    document.addEventListener("keydown", listener);
    return () => document.removeEventListener("keydown", listener);
  }, [isOpen, onClose]);
}
