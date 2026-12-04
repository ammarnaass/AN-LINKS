"use client";

import React, { forwardRef, useId } from "react";
import { useTranslation, getFontClass } from "@/shared/i18n";

export interface AppInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  helperText?: string;
  startAdornment?: React.ReactNode;
  endAdornment?: React.ReactNode;
}

export const AppInput = forwardRef<HTMLInputElement, AppInputProps>(function AppInput(
  {
    label,
    error,
    helperText,
    startAdornment,
    endAdornment,
    className = "",
    disabled,
    id,
    ...props
  },
  ref
) {
  const { direction, locale } = useTranslation();
  const fontClass = getFontClass(locale);
  const reactId = useId();
  const inputId = id || (label ? `input-${label.replace(/\s+/g, "-")}-${reactId}` : reactId);
  const messageId = error || helperText ? `${inputId}-message` : undefined;
  const paddingStart = startAdornment ? "ps-10" : "ps-4";
  const paddingEnd = endAdornment ? "pe-10" : "pe-4";

  return (
    <div className={`w-full flex flex-col gap-1.5 ${fontClass}`} dir={direction}>
      {label && (
        <label htmlFor={inputId} className="text-xs font-semibold text-on-surface-variant px-0.5">
          {label}
        </label>
      )}

      <div className="relative w-full flex items-center" dir={props.dir ?? direction}>
        {startAdornment && (
          <div className="absolute start-3.5 flex items-center pointer-events-none text-outline">
            {startAdornment}
          </div>
        )}

        <input
          ref={ref}
          id={inputId}
          disabled={disabled}
          aria-invalid={Boolean(error)}
          aria-describedby={messageId}
          className={`w-full bg-surface-container-low border text-on-surface text-sm rounded-xl py-2.5 transition-all duration-200 placeholder:text-outline/60 focus:outline-none focus:ring-2 disabled:opacity-50 disabled:cursor-not-allowed ${
            error
              ? "border-error focus:ring-error/30"
              : "border-outline-variant/40 focus:border-primary focus:ring-primary/20"
          } ${paddingStart} ${paddingEnd} ${className}`}
          {...props}
        />

        {endAdornment && (
          <div className="absolute end-3.5 flex items-center text-outline">
            {endAdornment}
          </div>
        )}
      </div>

      {error ? (
        <p id={messageId} role="alert" className="text-xs text-error font-medium px-0.5">
          {error}
        </p>
      ) : helperText ? (
        <p id={messageId} className="text-xs text-on-surface-variant/70 px-0.5">
          {helperText}
        </p>
      ) : null}
    </div>
  );
});
