import { ServiceError, type LocalizedMessageMap } from "@/shared/lib/service-error";

export const COURSE_CERT_ERRORS = {
  TOKEN_REQUIRED: {
    status: 403,
    messages: {
      ar: "رمز الاشتراك مطلوب لإصدار الشهادة",
      en: "Enrollment access token is required to issue a certificate",
      fr: "Un jeton d'inscription est requis pour délivrer le certificat",
    },
  },
  ACCESS_FORBIDDEN: {
    status: 403,
    messages: {
      ar: "لا تملك صلاحية وصول سارية لهذه الدورة",
      en: "You do not have active access to this course",
      fr: "Vous n'avez pas d'accès actif à ce cours",
    },
  },
  COURSE_NOT_FOUND: {
    status: 404,
    messages: {
      ar: "الدورة غير موجودة",
      en: "Course not found",
      fr: "Cours introuvable",
    },
  },
  NO_LESSONS: {
    status: 400,
    messages: {
      ar: "لا توجد دروس في هذه الدورة بعد",
      en: "This course does not contain any lessons yet",
      fr: "Ce cours ne contient aucune leçon pour le moment",
    },
  },
  INCOMPLETE_COURSE: {
    status: 400,
    messages: {
      ar: "يجب إتمام 100% من دروس الدورة لإصدار الشهادة الموثقة",
      en: "Complete 100% of course lessons to issue your verified certificate",
      fr: "Terminez 100 % des leçons pour obtenir votre certificat vérifié",
    },
  },
} as const satisfies Record<string, { status: number; messages: LocalizedMessageMap }>;

export function courseCertError(key: keyof typeof COURSE_CERT_ERRORS): ServiceError {
  const entry = COURSE_CERT_ERRORS[key];
  return new ServiceError(`COURSE_CERT_${key}`, entry.status, entry.messages);
}
