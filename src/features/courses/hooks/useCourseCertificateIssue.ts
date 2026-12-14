"use client";

import type React from "react";
import { useState } from "react";
import { useTranslation } from "@/shared/i18n";
import { issueCourseCertificate } from "../services/course-curriculum.client";

/** Handles issuing completion certificates for enrolled students. */
export function useCourseCertificateIssue(productId: string, token?: string) {
  const { t } = useTranslation();
  const [studentName, setStudentName] = useState("");
  const [certificateCode, setCertificateCode] = useState<string | null>(null);
  const [verifyUrl, setVerifyUrl] = useState<string | null>(null);
  const [issuing, setIssuing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleIssue(e: React.FormEvent) {
    e.preventDefault();
    setIssuing(true);
    setError(null);
    try {
      const { ok, data } = await issueCourseCertificate(productId, token, studentName);
      if (!ok || !data.success) {
        setError(data.error || t("portals.courses.certIssueError"));
        return;
      }
      setCertificateCode(data.certificate?.certificateCode || null);
      setVerifyUrl(data.verifyUrl || null);
    } finally {
      setIssuing(false);
    }
  }

  return {
    studentName,
    setStudentName,
    certificateCode,
    verifyUrl,
    issuing,
    error,
    handleIssue,
  };
}
