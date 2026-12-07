"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { AlertTriangle, RefreshCw, Home } from "lucide-react";
import { AppButton } from "@/shared/ui";
import {
  getErrorBoundaryCopy,
  resolveClientBrowserLocale,
} from "@/shared/i18n/utils/public-html-locale";

export default function GlobalErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const [locale] = useState(() => resolveClientBrowserLocale());
  const copy = getErrorBoundaryCopy(locale);

  useEffect(() => {
    console.error("Unhandled Application Error:", error);
  }, [error]);

  return (
    <div
      className={`min-h-screen w-full flex flex-col items-center justify-center p-4 bg-surface text-on-surface ${copy.fontClass}`}
      lang={copy.lang}
      dir={copy.dir}
    >
      <div className="max-w-md w-full p-8 rounded-3xl bg-surface-container-low border border-outline-variant/30 text-center space-y-6 shadow-2xl">
        <div className="w-16 h-16 rounded-2xl bg-amber-500/10 text-amber-400 mx-auto flex items-center justify-center">
          <AlertTriangle className="w-8 h-8" />
        </div>

        <div className="space-y-2">
          <h1 className="text-2xl font-black text-on-surface">{copy.app.title}</h1>
          <p className="text-xs text-on-surface-variant leading-relaxed">
            {copy.app.desc}
          </p>
          {error.digest && (
            <p className="text-[11px] font-mono text-on-surface-variant/60" dir="ltr">
              Ref: {error.digest}
            </p>
          )}
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
          <AppButton
            variant="primary"
            size="md"
            fullWidth
            onClick={() => reset()}
            leftIcon={<RefreshCw className="w-4 h-4" />}
          >
            {copy.app.retry}
          </AppButton>
          <Link href="/" className="w-full">
            <AppButton
              variant="outline"
              size="md"
              fullWidth
              leftIcon={<Home className="w-4 h-4" />}
            >
              {copy.app.home}
            </AppButton>
          </Link>
        </div>
      </div>
    </div>
  );
}
