import { ServiceError, type LocalizedMessageMap } from "@/shared/lib/service-error";

export const NFC_ORDER_ERRORS = {
  NOT_FOUND: {
    status: 404,
    messages: {
      ar: "طلب بطاقة NFC غير موجود",
      en: "NFC card order not found",
      fr: "Commande de carte NFC introuvable",
    },
  },
  CANCEL_NON_PENDING: {
    status: 400,
    messages: {
      ar: "لا يمكن إلغاء إلا الطلبات التي ما زالت بانتظار الدفع",
      en: "Only pending-payment orders can be cancelled",
      fr: "Seules les commandes en attente de paiement peuvent être annulées",
    },
  },
  INVALID_STATUS_FILTER: {
    status: 400,
    messages: {
      ar: "حالة تصفية الطلبات غير صالحة",
      en: "Invalid NFC order status filter",
      fr: "Filtre de statut de commande invalide",
    },
  },
  INVALID_STATUS: {
    status: 400,
    messages: {
      ar: "حالة طلب NFC غير صالحة",
      en: "Invalid NFC order status",
      fr: "Statut de commande NFC invalide",
    },
  },
  IMMUTABLE_CANCELLED: {
    status: 400,
    messages: {
      ar: "لا يمكن تغيير حالة طلب ملغى",
      en: "Cannot modify status of a cancelled order",
      fr: "Impossible de modifier une commande annulée",
    },
  },
  IMMUTABLE_REFUNDED: {
    status: 400,
    messages: {
      ar: "لا يمكن تغيير حالة طلب مسترد",
      en: "Cannot modify status of a refunded order",
      fr: "Impossible de modifier une commande remboursée",
    },
  },
  REFUND_VIA_FLOW: {
    status: 400,
    messages: {
      ar: "يجب تنفيذ الاسترداد عبر مسار الاسترداد المعتمد",
      en: "Refunds must be processed through the official refund endpoint",
      fr: "Le remboursement doit passer par la procédure dédiée",
    },
  },
  IMMUTABLE_DELIVERED: {
    status: 400,
    messages: {
      ar: "لا يمكن تغيير حالة طلب تم تسليمه بالفعل",
      en: "Cannot modify status of a delivered order",
      fr: "Impossible de modifier une commande déjà livrée",
    },
  },
  CANCEL_PAID_FORBIDDEN: {
    status: 400,
    messages: {
      ar: "لا يمكن إلغاء طلب مدفوع مباشرة؛ استخدم مسار الاسترداد المعتمد",
      en: "Cannot cancel a paid order directly; issue a refund instead",
      fr: "Impossible d'annuler une commande payée ; utilisez le remboursement",
    },
  },
  SHIP_UNPAID_FORBIDDEN: {
    status: 400,
    messages: {
      ar: "لا يمكن تجهيز أو شحن طلب لم يُؤكَّد دفعه بعد",
      en: "Cannot process or ship an unpaid order",
      fr: "Impossible de traiter ou d'expédier une commande non payée",
    },
  },
  REVERT_PENDING_FORBIDDEN: {
    status: 400,
    messages: {
      ar: "لا يمكن إرجاع الطلب إلى بانتظار الدفع",
      en: "Cannot revert an order back to pending payment",
      fr: "Impossible de repasser la commande en attente de paiement",
    },
  },
  TRACKING_REQUIRED: {
    status: 400,
    messages: {
      ar: "يجب إدخال رقم التتبع قبل تحويل الطلب إلى قيد الشحن",
      en: "A tracking number is required before marking the order in transit",
      fr: "Un numéro de suivi est requis avant d'expédier la commande",
    },
  },
  INVALID_TRANSITION: {
    status: 400,
    messages: {
      ar: "لا يمكن تخطي مراحل التجهيز والشحن أو الرجوع للخلف",
      en: "Invalid order status transition order",
      fr: "Transition de statut non autorisée",
    },
  },
  CONCURRENT_CONFLICT: {
    status: 409,
    messages: {
      ar: "تغيّرت حالة الطلب أثناء التنفيذ؛ حدّث الصفحة وأعد المحاولة",
      en: "Order state changed concurrently; please refresh and retry",
      fr: "Le statut de la commande a changé entre-temps ; veuillez actualiser",
    },
  },
} as const satisfies Record<string, { status: number; messages: LocalizedMessageMap }>;

export function nfcOrderError(key: keyof typeof NFC_ORDER_ERRORS): ServiceError {
  const entry = NFC_ORDER_ERRORS[key];
  return new ServiceError(`NFC_${key}`, entry.status, entry.messages);
}
