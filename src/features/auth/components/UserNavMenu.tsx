"use client";

import React from "react";
import Image from "next/image";
import { signOut } from "next-auth/react";
import { cancelOAuth2faSession } from "../services/auth-flows.client";
import { Shield, LogOut, Sparkles } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import { clearAuthCache } from "../hooks/useCurrentUser";
import { UserNavMenuLinks } from "./UserNavMenuLinks";

export interface UserNavMenuProps {
  user: {
    name?: string | null;
    username?: string | null;
    email?: string | null;
    image?: string | null;
  };
  isAdmin: boolean;
  onClose: () => void;
}

export function UserNavMenu({ user, isAdmin, onClose }: UserNavMenuProps) {
  const { t, direction } = useTranslation();
  const [imgError, setImgError] = React.useState(false);
  const displayName = user.name || user.username || t("auth.defaultUser");
  const userInitial = displayName.charAt(0).toUpperCase();

  return (
    <div
      dir={direction}
      className="absolute end-0 mt-2 w-72 rounded-2xl bg-surface-container-lowest/95 backdrop-blur-2xl border border-outline-variant/40 shadow-2xl p-2.5 z-50 animate-in fade-in zoom-in-95 duration-150 text-start"
    >
      <div className="p-3 rounded-xl bg-surface-container-low border border-white/5 space-y-2">
        <div className="flex items-center gap-3">
          <div className="relative shrink-0">
            {user.image && !imgError ? (
              <Image
                unoptimized
                width={40}
                height={40}
                src={user.image}
                alt={displayName}
                onError={() => setImgError(true)}
                className="w-10 h-10 rounded-full object-cover ring-2 ring-primary/40"
              />
            ) : (
              <div className="w-10 h-10 rounded-full bg-primary-container text-on-primary-container flex items-center justify-center font-bold text-sm">
                {userInitial}
              </div>
            )}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-black text-on-surface truncate">{displayName}</p>
            <p className="text-xs text-on-surface-variant truncate font-mono" dir="ltr">
              {user.email}
            </p>
          </div>
        </div>

        <div className="pt-1 flex items-center justify-between">
          {isAdmin ? (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-error-container/40 text-error border border-error/30 text-[11px] font-bold">
              <Shield className="w-3 h-3 shrink-0" />
              <span>{t("auth.adminRoleBadge")}</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-primary-container/40 text-primary border border-primary/20 text-[11px] font-semibold">
              <Sparkles className="w-3 h-3 shrink-0" />
              <span>{t("auth.clientRoleBadge")}</span>
            </span>
          )}
          {user.username && (
            <span className="text-[11px] text-outline font-mono" dir="ltr">
              @{user.username}
            </span>
          )}
        </div>
      </div>

      <UserNavMenuLinks isAdmin={isAdmin} username={user.username} onClose={onClose} t={t} />

      <div className="border-t border-outline-variant/30 my-1" />

      <button
        type="button"
        onClick={async () => {
          onClose();
          clearAuthCache();
          await cancelOAuth2faSession();
          await signOut({ callbackUrl: "/login" });
        }}
        className="w-full flex items-center gap-2.5 p-2 rounded-xl text-error hover:bg-error-container/20 text-xs font-bold transition-all cursor-pointer"
      >
        <LogOut className="w-4 h-4 shrink-0" />
        <span>{t("auth.logout")}</span>
      </button>
    </div>
  );
}
