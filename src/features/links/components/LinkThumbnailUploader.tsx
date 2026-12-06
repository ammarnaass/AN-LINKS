"use client";

import React, { useState, useRef, useEffect } from "react";
import { Upload, Trash2, Image as ImageIcon, Loader2, Link as LinkIcon } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import { LinkData } from "../types/links.types";
import { MAX_IMAGE_FILE_SIZE, MAX_IMAGE_FILE_SIZE_MB } from "@/shared/constants/upload";
import { sanitizeThumbnailUrl } from "@/shared/utils";

interface LinkThumbnailUploaderProps {
  link: LinkData;
  onUpdate: (updated: LinkData) => void;
}

/** Thumbnail uploader and external URL input for an individual link card. */
export function LinkThumbnailUploader({ link, onUpdate }: LinkThumbnailUploaderProps) {
  const { t } = useTranslation();
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [showUrlInput, setShowUrlInput] = useState(false);
  const [urlInput, setUrlInput] = useState(link.thumbnailUrl || "");
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setUrlInput(link.thumbnailUrl || "");
  }, [link.thumbnailUrl]);

  const handleUpload = async (file: File) => {
    setUploadError(null);
    if (!file.type.startsWith("image/")) {
      setUploadError(t("links.invalidImageFile"));
      return;
    }
    if (file.size > MAX_IMAGE_FILE_SIZE) {
      setUploadError(t("links.maxImageSize", { mb: MAX_IMAGE_FILE_SIZE_MB }));
      return;
    }

    try {
      setIsUploading(true);
      const formData = new FormData();
      formData.append("file", file);

      const res = await fetch("/api/upload", { method: "POST", body: formData });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || t("links.uploadFailed"));
      }
      onUpdate({ ...link, thumbnailUrl: data.url });
    } catch (err: unknown) {
      setUploadError(err instanceof Error ? err.message : t("links.uploadError"));
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <label className="font-bold text-on-surface flex items-center gap-1.5">
          <ImageIcon className="w-3.5 h-3.5 text-primary" />
          <span>{t("links.thumbTitle")}</span>
        </label>
        {link.thumbnailUrl && (
          <button
            type="button"
            onClick={() => onUpdate({ ...link, thumbnailUrl: null })}
            className="text-error hover:underline flex items-center gap-1"
          >
            <Trash2 className="w-3 h-3" />
            <span>{t("links.removeImage")}</span>
          </button>
        )}
      </div>

      <div className="flex items-center gap-3">
        {link.thumbnailUrl ? (
          <div className="relative w-12 h-12 rounded-xl overflow-hidden border border-white/20 shadow-sm shrink-0">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={link.thumbnailUrl} alt="" className="w-full h-full object-cover" />
          </div>
        ) : (
          <div className="w-12 h-12 rounded-xl bg-surface-container-highest border border-dashed border-outline-variant/40 flex items-center justify-center text-on-surface-variant shrink-0">
            <ImageIcon className="w-5 h-5 opacity-50" />
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2 flex-1">
          <button
            type="button"
            disabled={isUploading}
            onClick={() => fileInputRef.current?.click()}
            className="px-3 py-1.5 rounded-lg bg-surface-container-highest hover:bg-surface-container-high text-on-surface font-semibold flex items-center gap-1.5 transition disabled:opacity-50"
          >
            {isUploading ? <Loader2 className="w-3 h-3 animate-spin" /> : <Upload className="w-3 h-3" />}
            <span>{link.thumbnailUrl ? t("links.changeImage") : t("links.uploadImage")}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowUrlInput(!showUrlInput)}
            className="px-3 py-1.5 rounded-lg bg-surface-container text-on-surface-variant hover:text-on-surface transition flex items-center gap-1"
          >
            <LinkIcon className="w-3 h-3" />
            <span>{showUrlInput ? t("links.hide") : t("links.externalUrl")}</span>
          </button>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void handleUpload(f);
          }}
          className="hidden"
        />
      </div>

      {uploadError && <p className="text-error text-[11px] font-medium">{uploadError}</p>}

      {showUrlInput && (
        <div className="flex items-center gap-2">
          <input
            type="text"
            placeholder="https://example.com/image.jpg"
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            dir="ltr"
            className="flex-1 px-3 py-1.5 rounded-lg bg-surface-container-lowest border border-outline-variant/40 text-on-surface text-xs"
          />
          <button
            type="button"
            onClick={() => {
              setUploadError(null);
              const trimmed = urlInput.trim();
              if (!trimmed) {
                onUpdate({ ...link, thumbnailUrl: null });
                return;
              }
              const checked = sanitizeThumbnailUrl(trimmed);
              if (!checked.valid || !checked.normalizedUrl) {
                setUploadError(checked.error || t("links.invalidThumbUrl"));
                return;
              }
              onUpdate({ ...link, thumbnailUrl: checked.normalizedUrl });
            }}
            className="px-3 py-1.5 rounded-lg bg-primary text-on-primary font-bold text-xs"
          >
            {t("links.apply")}
          </button>
        </div>
      )}
    </div>
  );
}
