"use client";

import React from "react";
import { AdminUserItem } from "../types/admin.types";
import { AppBadge, AppButton } from "@/shared/ui";
import { Shield, UserCheck, UserX, ExternalLink, ShieldCheck, MapPin, Trash2 } from "lucide-react";

interface AdminUserRowProps {
  user: AdminUserItem;
  isUpdating: boolean;
  onToggleSuspend: (userId: string, currentSuspended: boolean) => void;
  onToggleRole: (userId: string, currentRole: string) => void;
  onDeleteUser?: (userId: string) => void;
  onEditLocation?: (user: AdminUserItem) => void;
}

/** Single row inside the AdminUsersTab table with role, status, location, and moderation controls. */
export function AdminUserRow({
  user: u,
  isUpdating,
  onToggleSuspend,
  onToggleRole,
  onDeleteUser,
  onEditLocation,
}: AdminUserRowProps) {
  const isAdmin = u.role === "ADMIN";

  return (
    <tr className="hover:bg-surface-container/40 transition-colors">
      <td className="py-3 px-4">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-full bg-primary/10 text-primary flex items-center justify-center font-bold text-xs ring-1 ring-primary/30">
            {u.displayName.charAt(0).toUpperCase()}
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="font-bold text-on-surface">{u.displayName}</span>
              <a
                href={`/${u.username}`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-on-surface-variant hover:text-primary"
                title="معاينة الصفحة العامة"
              >
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
            <span className="text-[11px] text-primary font-mono" dir="ltr">@{u.username}</span>
          </div>
        </div>
      </td>
      <td className="py-3 px-4 text-on-surface-variant font-mono" dir="ltr">{u.email}</td>
      <td className="py-3 px-4">
        {u.location ? (
          <button
            type="button"
            onClick={() => onEditLocation?.(u)}
            className="flex items-center gap-1.5 text-on-surface hover:text-primary transition-colors text-start group cursor-pointer"
            title="انقر لتعديل مكان الإقامة"
          >
            <MapPin className="w-3.5 h-3.5 text-red-400 shrink-0 group-hover:scale-110 transition-transform" />
            <span className="font-medium text-xs truncate max-w-[130px] group-hover:underline">
              {u.location}
            </span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => onEditLocation?.(u)}
            className="flex items-center gap-1 text-[11px] text-on-surface-variant/60 hover:text-primary transition-colors cursor-pointer"
            title="انقر لإضافة مكان الإقامة"
          >
            <MapPin className="w-3 h-3 shrink-0" />
            <span>إضافة</span>
          </button>
        )}
      </td>
      <td className="py-3 px-4">
        {isAdmin ? (
          <AppBadge variant="primary" size="sm" className="gap-1 font-bold">
            <Shield className="w-3 h-3" />
            <span>مشغّل</span>
          </AppBadge>
        ) : (
          <AppBadge variant="neutral" size="sm">عميل</AppBadge>
        )}
      </td>
      <td className="py-3 px-4 font-bold text-on-surface">{u.linksCount}</td>
      <td className="py-3 px-4">
        <div className="flex items-center gap-1.5 flex-wrap">
          {u.isSuspended ? (
            <AppBadge variant="error" size="sm" dot>موقوف</AppBadge>
          ) : (
            <AppBadge variant="success" size="sm" dot>نشط</AppBadge>
          )}
          {u.deletionRequestedAt && (
            <AppBadge variant="warning" size="sm">طلب حذف</AppBadge>
          )}
        </div>
      </td>
      <td className="py-3 px-4 text-end">
        <div className="inline-flex items-center gap-2">
          <AppButton
            variant={isAdmin ? "outline" : "secondary"}
            size="sm"
            isLoading={isUpdating}
            onClick={() => onToggleRole(u.id, u.role)}
            leftIcon={<ShieldCheck className="w-3.5 h-3.5" />}
            title={isAdmin ? "تنزيل إلى عميل عادي" : "ترقية إلى مدير النظام"}
          >
            {isAdmin ? "تنزيل لعميل" : "ترقية لمدير"}
          </AppButton>

          <AppButton
            variant={u.isSuspended ? "outline" : "danger"}
            size="sm"
            isLoading={isUpdating}
            onClick={() => onToggleSuspend(u.id, u.isSuspended)}
            leftIcon={u.isSuspended ? <UserCheck className="w-3.5 h-3.5" /> : <UserX className="w-3.5 h-3.5" />}
          >
            {u.isSuspended ? "تنشيط" : "إيقاف"}
          </AppButton>

          {u.deletionRequestedAt && onDeleteUser && (
            <AppButton
              variant="danger"
              size="sm"
              isLoading={isUpdating}
              onClick={() => {
                if (window.confirm(`حذف حساب @${u.username} نهائياً؟`)) {
                  onDeleteUser(u.id);
                }
              }}
              leftIcon={<Trash2 className="w-3.5 h-3.5" />}
            >
              حذف نهائي
            </AppButton>
          )}
        </div>
      </td>
    </tr>
  );
}
