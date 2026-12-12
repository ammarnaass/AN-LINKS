import React from "react";
import { notFound } from "next/navigation";
import { verifyPublicCertificate } from "@/features/courses/server";
import { CertificateVerificationView } from "@/features/courses";

export default async function CertificateVerificationPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  const cert = await verifyPublicCertificate(code);

  if (!cert) {
    notFound();
  }

  return (
    <CertificateVerificationView
      courseTitle={cert.courseTitle}
      studentName={cert.studentName}
      studentEmail={cert.studentEmail}
      certificateCode={cert.certificateCode}
      issuedAt={cert.issuedAt.toISOString()}
    />
  );
}
