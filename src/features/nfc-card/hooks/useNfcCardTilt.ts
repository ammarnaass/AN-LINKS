"use client";

import type React from "react";
import { useCallback, useEffect, useRef, useState } from "react";

/** Manage 3D tilt angles, glare coordinates, flip, and auto-rotation loop for NFC card preview. */
export function useNfcCardTilt() {
  const containerRef = useRef<HTMLDivElement>(null);
  const rotateYRef = useRef(0);
  const [rotateX, setRotateX] = useState(0);
  const [rotateY, setRotateY] = useState(0);
  const [glare, setGlare] = useState({ x: 50, y: 50, opacity: 0 });
  const [isFlipped, setIsFlipped] = useState(false);
  const [isAutoRotating, setIsAutoRotating] = useState(false);
  const [enableGlare, setEnableGlare] = useState(true);

  useEffect(() => {
    rotateYRef.current = rotateY;
  }, [rotateY]);

  useEffect(() => {
    if (!isAutoRotating) return;
    let animId = 0;
    let currentY = rotateYRef.current;
    let lastTs = performance.now();

    const animate = (now: number) => {
      const dt = Math.min(50, now - lastTs);
      lastTs = now;
      currentY = (currentY + dt * 0.042) % 360;
      rotateYRef.current = currentY;
      setRotateY(currentY);
      setRotateX(Math.sin((currentY * Math.PI) / 180) * 8);
      animId = requestAnimationFrame(animate);
    };

    animId = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(animId);
  }, [isAutoRotating]);

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (isAutoRotating || !containerRef.current) return;
      const rect = containerRef.current.getBoundingClientRect();
      const xNorm = (e.clientX - rect.left) / rect.width;
      const yNorm = (e.clientY - rect.top) / rect.height;
      setRotateX((0.5 - yNorm) * 26);
      setRotateY((xNorm - 0.5) * 26);
      setGlare({ x: xNorm * 100, y: yNorm * 100, opacity: 1 });
    },
    [isAutoRotating]
  );

  const handlePointerLeave = useCallback(() => {
    if (isAutoRotating) return;
    setRotateX(0);
    setRotateY(0);
    setGlare((prev) => ({ ...prev, opacity: 0 }));
  }, [isAutoRotating]);

  const handleReset = useCallback(() => {
    setIsAutoRotating(false);
    setIsFlipped(false);
    setRotateX(0);
    setRotateY(0);
    setGlare({ x: 50, y: 50, opacity: 0 });
  }, []);

  return {
    containerRef, rotateX, rotateY, glare, isFlipped, setIsFlipped,
    isAutoRotating, setIsAutoRotating, enableGlare, setEnableGlare,
    handlePointerMove, handlePointerLeave, handleReset,
  };
}
