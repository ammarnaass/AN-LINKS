import type { Locale } from "@/shared/i18n/types/i18n.types";
import { validateReportInput } from "../validators/report.validator";
import type { ReportValidationInput } from "../types/bio.types";
import { submitBioContentReport } from "./report.service";

export interface BioReportOutcome {
  status: number;
  payload: unknown;
}

const REPORT_MESSAGES: Record<
  Locale,
  { required: string; submitted: string; failed: string }
> = {
  ar: {
    required: "اسم المستخدم وسبب البلاغ مطلوبان",
    submitted: "شكراً لتعاونك، تم استلام البلاغ وسيتم مراجعته من قِبل الفريق.",
    failed: "حدث خطأ أثناء إرسال البلاغ. يرجى المحاولة لاحقاً.",
  },
  en: {
    required: "Username and report reason are required",
    submitted: "Thank you. Your report has been received and will be reviewed by our team.",
    failed: "Failed to submit report. Please try again later.",
  },
  fr: {
    required: "Le nom d'utilisateur et le motif sont requis",
    submitted: "Merci. Votre signalement a été reçu et sera examiné par notre équipe.",
    failed: "Échec de l'envoi du signalement. Réessayez plus tard.",
  },
};

export function getBioReportErrorMessage(reqLocale: Locale): string {
  return REPORT_MESSAGES[reqLocale].failed;
}

/** Validate a public bio content report payload and persist it. */
export async function submitBioReportRequest(params: {
  body: Record<string, unknown>;
  reqLocale: Locale;
  reporterIp: string;
}): Promise<BioReportOutcome> {
  const { body, reqLocale, reporterIp } = params;
  if (typeof body?.username !== "string" || typeof body?.reason !== "string") {
    return { status: 400, payload: { success: false, error: REPORT_MESSAGES[reqLocale].required } };
  }
  const validation = validateReportInput(body as unknown as ReportValidationInput, reqLocale);
  if (!validation.valid) {
    return { status: 400, payload: { success: false, error: validation.error } };
  }
  await submitBioContentReport({
    username: validation.username!,
    reason: validation.reason!,
    details: validation.details,
    reporterIp,
  });
  return {
    status: 201,
    payload: { success: true, message: REPORT_MESSAGES[reqLocale].submitted },
  };
}
