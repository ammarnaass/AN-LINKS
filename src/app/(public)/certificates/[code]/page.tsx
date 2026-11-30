import React from "react";
import { notFound } from "next/navigation";
import { Award, ShieldCheck } from "lucide-react";
import { verifyPublicCertificate } from "@/features/courses/server/course-certificate.service";

function maskStudentEmail(email?: string | null): string {
  if (!email) return "متدرب موثّق";
  const [local, domain] = email.split("@");
  if (!domain) return "متدرب موثّق";
  const prefix = local.slice(0, Math.min(2, local.length));
  return `${prefix}***@${domain}`;
}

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
    <main className="min-h-screen bg-surface text-on-surface flex items-center justify-center p-6 font-cairo" dir="rtl">
      <div className="max-w-xl w-full rounded-3xl bg-surface-container-low border-2 border-emerald-500/40 p-8 text-center space-y-5 shadow-2xl">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/15 text-emerald-400 text-xs font-bold">
          <ShieldCheck className="w-4 h-4" /> شهادة إتمام موثقة | AN LINKS
        </div>
        <Award className="w-14 h-14 text-amber-400 mx-auto" />
        <h1 className="text-2xl font-black">{cert.courseTitle}</h1>
        <p className="text-sm text-on-surface-variant">
          تشهد المنصة بأن{" "}
          <strong className="text-on-surface">{cert.studentName || maskStudentEmail(cert.studentEmail)}</strong>{" "}
          أتمّ جميع دروس الدورة بنجاح (100%).
        </p>
        <div className="pt-4 border-t border-outline-variant/30 flex items-center justify-between text-xs text-on-surface-variant">
          <span>تاريخ الإصدار: {cert.issuedAt.toLocaleDateString("ar-SA")}</span>
          <span className="font-mono font-bold text-primary" dir="ltr">{cert.certificateCode}</span>
        </div>
      </div>
    </main>
  );
}
