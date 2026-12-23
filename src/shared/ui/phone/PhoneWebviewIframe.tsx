"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import { useTranslation } from "@/shared/i18n";

export interface PhoneWebviewIframeProps {
  username: string;
  refreshKey?: number;
  className?: string;
  livePayload?: unknown;
}

export function PhoneWebviewIframe({
  username,
  refreshKey = 0,
  className = "",
  livePayload,
}: PhoneWebviewIframeProps) {
  const { t } = useTranslation();
  const [isLoading, setIsLoading] = useState(true);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const srcUrl = `/${username}?preview=true`;

  const pushStateToIframe = useCallback(() => {
    const win = iframeRef.current?.contentWindow;
    if (!win || !livePayload || typeof window === "undefined") return;
    win.postMessage(
      { type: "ANLINKS_PREVIEW_STATE", payload: livePayload },
      window.location.origin
    );
  }, [livePayload]);

  useEffect(() => {
    pushStateToIframe();
  }, [pushStateToIframe]);

  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (typeof window === "undefined" || e.origin !== window.location.origin) return;
      if (e.data?.type === "ANLINKS_PREVIEW_READY") {
        pushStateToIframe();
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [pushStateToIframe]);

  return (
    <div className={`relative w-full h-full flex flex-col bg-surface-container-lowest ${className}`}>
      {isLoading && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-surface-container-lowest/90 backdrop-blur-sm gap-2 text-xs text-on-surface-variant">
          <Loader2 className="w-5 h-5 text-primary animate-spin" />
          <span>{t("appearance.phoneLoadingWebview")}</span>
        </div>
      )}

      <iframe
        ref={iframeRef}
        key={`${username}-${refreshKey}`}
        src={srcUrl}
        title="Phone Live Webview"
        onLoad={() => {
          setIsLoading(false);
          pushStateToIframe();
        }}
        className="w-full h-full border-none select-auto flex-1 bg-transparent"
        sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
      />
    </div>
  );
}
