-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "PlatformCategory" AS ENUM ('SOCIAL', 'VIDEO', 'MESSAGING', 'COMMERCE', 'DEV', 'MUSIC', 'PROFESSIONAL', 'CUSTOM');

-- CreateEnum
CREATE TYPE "NotificationType" AS ENUM ('ANNOUNCEMENT', 'SUCCESS', 'WARNING', 'URGENT', 'PROMO', 'CUSTOM');

-- CreateEnum
CREATE TYPE "NotificationTarget" AS ENUM ('ALL', 'CREATORS_ONLY', 'VISITORS_ONLY', 'ADMINS_ONLY');

-- CreateEnum
CREATE TYPE "NotificationPosition" AS ENUM ('BOTTOM_LEFT', 'TOP_LEFT', 'BOTTOM_CENTER');

-- CreateEnum
CREATE TYPE "NfcOrderStatus" AS ENUM ('PENDING_PAYMENT', 'PAID_PENDING_PRINT', 'PRINTED', 'IN_TRANSIT', 'DELIVERED', 'CANCELLED', 'REFUND_PENDING', 'REFUNDED');

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT,
    "username" TEXT NOT NULL,
    "role" TEXT NOT NULL DEFAULT 'USER',
    "emailVerified" TIMESTAMP(3),
    "isSuspended" BOOLEAN NOT NULL DEFAULT false,
    "isDeleted" BOOLEAN NOT NULL DEFAULT false,
    "deletedAt" TIMESTAMP(3),
    "newsletterOptOut" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "referralCode" TEXT,
    "referredById" TEXT,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Profile" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "displayName" TEXT NOT NULL,
    "bio" TEXT,
    "avatarUrl" TEXT,
    "phone" TEXT,
    "location" TEXT,
    "seoIndexing" BOOLEAN NOT NULL DEFAULT true,
    "themeKey" TEXT NOT NULL DEFAULT 'layanDark',
    "accentColor" TEXT NOT NULL DEFAULT '#4edea3',
    "buttonStyle" TEXT NOT NULL DEFAULT 'filled',
    "borderRadius" TEXT NOT NULL DEFAULT 'rounded-xl',
    "font" TEXT NOT NULL DEFAULT 'Cairo',
    "backgroundType" TEXT NOT NULL DEFAULT 'THEME',
    "customBackground" TEXT,
    "buttonShadow" TEXT NOT NULL DEFAULT 'none',
    "socialPosition" TEXT NOT NULL DEFAULT 'top',
    "cardStyle" TEXT NOT NULL DEFAULT 'glass',
    "layoutMode" TEXT NOT NULL DEFAULT 'LIST',
    "bgOverlayOpacity" INTEGER NOT NULL DEFAULT 40,
    "isPublished" BOOLEAN NOT NULL DEFAULT true,
    "metaPixelId" TEXT,
    "tiktokPixelId" TEXT,
    "googleAnalyticsId" TEXT,
    "snapchatPixelId" TEXT,
    "customDomain" TEXT,
    "domainVerified" BOOLEAN NOT NULL DEFAULT false,
    "domainVerificationToken" TEXT,
    "domainVerifiedAt" TIMESTAMP(3),
    "avatarFrameShape" TEXT NOT NULL DEFAULT 'circle',
    "avatarBorderWidth" TEXT NOT NULL DEFAULT '2',
    "avatarBorderColor" TEXT,
    "badgeEnabled" BOOLEAN NOT NULL DEFAULT true,
    "badgeShape" TEXT NOT NULL DEFAULT 'circle',
    "badgeSize" TEXT NOT NULL DEFAULT 'md',
    "badgeColor" TEXT,
    "badgeIcon" TEXT NOT NULL DEFAULT 'CheckCircle2',
    "newsletterEnabled" BOOLEAN NOT NULL DEFAULT true,
    "newsletterTitle" TEXT,
    "newsletterSubtitle" TEXT,
    "newsletterButtonText" TEXT,
    "welcomeSubject" TEXT,
    "welcomeBody" TEXT,
    "welcomeGiftUrl" TEXT,
    "timezone" TEXT NOT NULL DEFAULT 'Asia/Riyadh',
    "whatsappAlertsEnabled" BOOLEAN NOT NULL DEFAULT false,
    "vatNumber" TEXT,
    "aiPreferences" JSONB,

    CONSTRAINT "Profile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Platform" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "nameAr" TEXT NOT NULL,
    "nameEn" TEXT NOT NULL,
    "category" "PlatformCategory" NOT NULL DEFAULT 'SOCIAL',
    "defaultIcon" TEXT NOT NULL,
    "brandColor" TEXT NOT NULL,
    "domainPattern" TEXT NOT NULL,
    "urlPlaceholder" TEXT NOT NULL,
    "isEnabled" BOOLEAN NOT NULL DEFAULT true,
    "isVerified" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Platform_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Link" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "platformId" TEXT,
    "type" TEXT NOT NULL DEFAULT 'LINK',
    "title" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "icon" TEXT,
    "description" TEXT,
    "position" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "isPinned" BOOLEAN NOT NULL DEFAULT false,
    "isArchived" BOOLEAN NOT NULL DEFAULT false,
    "clicksCount" INTEGER NOT NULL DEFAULT 0,
    "thumbnailUrl" TEXT,
    "customBgColor" TEXT,
    "customTextColor" TEXT,
    "customBorderColor" TEXT,
    "customShadow" TEXT,
    "bentoSpan" TEXT NOT NULL DEFAULT '1x1',
    "scheduledStart" TIMESTAMP(3),
    "scheduledEnd" TIMESTAMP(3),
    "pinCode" TEXT,
    "isSensitive" BOOLEAN NOT NULL DEFAULT false,
    "abTestEnabled" BOOLEAN NOT NULL DEFAULT false,
    "abVariantTitle" TEXT,
    "abVariantUrl" TEXT,
    "abClicksA" INTEGER NOT NULL DEFAULT 0,
    "abClicksB" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Link_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SocialLink" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "platformId" TEXT,
    "network" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "SocialLink_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LinkClick" (
    "id" TEXT NOT NULL,
    "linkId" TEXT NOT NULL,
    "platformId" TEXT,
    "country" TEXT,
    "city" TEXT,
    "device" TEXT,
    "browser" TEXT,
    "os" TEXT,
    "referer" TEXT,
    "utmSource" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LinkClick_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DailyLinkStat" (
    "id" TEXT NOT NULL,
    "linkId" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "clicks" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "DailyLinkStat_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DailyProfileStat" (
    "id" TEXT NOT NULL,
    "username" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "views" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "DailyProfileStat_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Report" (
    "id" TEXT NOT NULL,
    "username" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "details" TEXT,
    "reporterIp" TEXT,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Report_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UserSession" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "sessionToken" TEXT NOT NULL,
    "ipAddress" TEXT,
    "userAgent" TEXT,
    "deviceType" TEXT NOT NULL DEFAULT 'desktop',
    "browser" TEXT,
    "os" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "lastActive" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "UserSession_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PaymentGateway" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "nameAr" TEXT NOT NULL,
    "nameEn" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "isEnabled" BOOLEAN NOT NULL DEFAULT false,
    "isTestMode" BOOLEAN NOT NULL DEFAULT true,
    "publishableKey" TEXT,
    "secretKeyEncrypted" TEXT,
    "webhookSecret" TEXT,
    "feePercentage" DOUBLE PRECISION NOT NULL DEFAULT 0.0,
    "feeFixed" DOUBLE PRECISION NOT NULL DEFAULT 0.0,
    "supportedCurrencies" TEXT[],
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PaymentGateway_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SubscriptionPlan" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "nameAr" TEXT NOT NULL,
    "nameEn" TEXT NOT NULL,
    "descriptionAr" TEXT,
    "badgeAr" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SubscriptionPlan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PlanPrice" (
    "id" TEXT NOT NULL,
    "planId" TEXT NOT NULL,
    "currency" TEXT NOT NULL,
    "billingCycle" TEXT NOT NULL,
    "amount" DOUBLE PRECISION NOT NULL,
    "originalAmount" DOUBLE PRECISION,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "externalPriceId" TEXT,

    CONSTRAINT "PlanPrice_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PlanQuota" (
    "id" TEXT NOT NULL,
    "planId" TEXT NOT NULL,
    "maxLinks" INTEGER NOT NULL DEFAULT 10,
    "allowCustomDomain" BOOLEAN NOT NULL DEFAULT false,
    "allowRemoveBranding" BOOLEAN NOT NULL DEFAULT false,
    "allowAdvancedThemes" BOOLEAN NOT NULL DEFAULT false,
    "allowDetailedAnalytics" BOOLEAN NOT NULL DEFAULT false,
    "allowPrioritySupport" BOOLEAN NOT NULL DEFAULT false,
    "customCssAllowed" BOOLEAN NOT NULL DEFAULT false,
    "storeCommissionRate" DOUBLE PRECISION NOT NULL DEFAULT 5.0,
    "allowAppointments" BOOLEAN NOT NULL DEFAULT false,
    "allowOutgoingWebhooks" BOOLEAN NOT NULL DEFAULT false,
    "allowAiCopilot" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "PlanQuota_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CurrencyConfig" (
    "code" TEXT NOT NULL,
    "nameAr" TEXT NOT NULL,
    "symbol" TEXT NOT NULL,
    "exchangeRateToUSD" DOUBLE PRECISION NOT NULL,
    "isBaseCurrency" BOOLEAN NOT NULL DEFAULT false,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "autoDetectCountries" TEXT[],
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CurrencyConfig_pkey" PRIMARY KEY ("code")
);

-- CreateTable
CREATE TABLE "PromotionCoupon" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "descriptionAr" TEXT,
    "discountType" TEXT NOT NULL,
    "discountValue" DOUBLE PRECISION NOT NULL,
    "maxUses" INTEGER,
    "usedCount" INTEGER NOT NULL DEFAULT 0,
    "maxUsesPerUser" INTEGER NOT NULL DEFAULT 1,
    "validFrom" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "validUntil" TIMESTAMP(3),
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "applicablePlanSlugs" TEXT[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PromotionCoupon_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UserSubscription" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "planId" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "billingCycle" TEXT NOT NULL,
    "currency" TEXT NOT NULL,
    "amountPaid" DOUBLE PRECISION NOT NULL,
    "couponCode" TEXT,
    "gatewayCode" TEXT NOT NULL,
    "gatewaySubscriptionId" TEXT,
    "currentPeriodStart" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "currentPeriodEnd" TIMESTAMP(3) NOT NULL,
    "cancelAtPeriodEnd" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "UserSubscription_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FinancialInvoice" (
    "id" TEXT NOT NULL,
    "invoiceNumber" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "planId" TEXT,
    "billingCycle" TEXT,
    "couponCode" TEXT,
    "amountSubtotal" DOUBLE PRECISION NOT NULL,
    "discountAmount" DOUBLE PRECISION NOT NULL DEFAULT 0.0,
    "vatRate" DOUBLE PRECISION NOT NULL DEFAULT 0.15,
    "taxAmount" DOUBLE PRECISION NOT NULL DEFAULT 0.0,
    "amountTotal" DOUBLE PRECISION NOT NULL,
    "zatcaQr" TEXT,
    "currency" TEXT NOT NULL,
    "gatewayCode" TEXT NOT NULL,
    "gatewayTxId" TEXT,
    "clientReferenceId" TEXT,
    "status" TEXT NOT NULL,
    "pdfUrl" TEXT,
    "paidAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FinancialInvoice_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FinancialAuditLog" (
    "id" TEXT NOT NULL,
    "adminId" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "entity" TEXT NOT NULL,
    "entityId" TEXT,
    "details" JSONB,
    "ipAddress" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FinancialAuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CreatorPayoutProfile" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "bankName" TEXT NOT NULL,
    "bankCode" TEXT NOT NULL,
    "iban" TEXT NOT NULL,
    "beneficiaryName" TEXT NOT NULL,
    "isVerified" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CreatorPayoutProfile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PayoutRequest" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "amount" DOUBLE PRECISION NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'SAR',
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "transferReference" TEXT,
    "rejectionReason" TEXT,
    "payoutRail" TEXT NOT NULL DEFAULT 'MANUAL',
    "sarieAckCode" TEXT,
    "sarieTxRef" TEXT,
    "sarieExecutionTime" TIMESTAMP(3),
    "externalPayoutRef" TEXT,
    "requestedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "processedAt" TIMESTAMP(3),
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PayoutRequest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UserTwoFactorAuth" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "secretEncrypted" TEXT NOT NULL,
    "backupCodesEncrypted" TEXT NOT NULL,
    "isEnabled" BOOLEAN NOT NULL DEFAULT false,
    "verifiedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "UserTwoFactorAuth_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SecurityAuditLog" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "eventType" TEXT NOT NULL,
    "ipAddress" TEXT,
    "userAgent" TEXT,
    "details" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SecurityAuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PasswordResetToken" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PasswordResetToken_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EmailVerificationToken" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EmailVerificationToken_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CreatorSubscriber" (
    "id" TEXT NOT NULL,
    "creatorId" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "name" TEXT,
    "source" TEXT DEFAULT 'bio_page',
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CreatorSubscriber_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "NewsletterBroadcast" (
    "id" TEXT NOT NULL,
    "creatorId" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "sentCount" INTEGER NOT NULL DEFAULT 0,
    "totalRecipients" INTEGER NOT NULL DEFAULT 0,
    "lastCursor" TEXT,
    "targetAudience" TEXT,
    "status" TEXT NOT NULL DEFAULT 'SENT',
    "sentAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "NewsletterBroadcast_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DigitalProduct" (
    "id" TEXT NOT NULL,
    "creatorId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "price" DOUBLE PRECISION NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'SAR',
    "productType" TEXT NOT NULL DEFAULT 'DIGITAL',
    "fileUrl" TEXT,
    "vaultAssetKey" TEXT,
    "vaultFileName" TEXT,
    "vaultContentType" TEXT,
    "bundleProductIds" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "salesCount" INTEGER NOT NULL DEFAULT 0,
    "isOrderBumpActive" BOOLEAN NOT NULL DEFAULT false,
    "orderBumpProductId" TEXT,
    "bumpPrice" DOUBLE PRECISION,
    "bumpHeadline" TEXT,
    "bumpDescription" TEXT,
    "isScarcityActive" BOOLEAN NOT NULL DEFAULT false,
    "flashSalePrice" DOUBLE PRECISION,
    "flashSaleEndsAt" TIMESTAMP(3),
    "stockLimit" INTEGER,
    "pppEnabled" BOOLEAN NOT NULL DEFAULT false,
    "aiBlueprint" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DigitalProduct_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DigitalOrder" (
    "id" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "creatorId" TEXT NOT NULL,
    "buyerEmail" TEXT NOT NULL,
    "buyerPhone" TEXT,
    "amount" DOUBLE PRECISION NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'SAR',
    "status" TEXT NOT NULL DEFAULT 'PAID',
    "gatewayCode" TEXT,
    "gatewayTxId" TEXT,
    "clientReferenceId" TEXT,
    "isSandbox" BOOLEAN NOT NULL DEFAULT false,
    "platformCommissionRate" DOUBLE PRECISION,
    "gatewayFeeAmount" DOUBLE PRECISION NOT NULL DEFAULT 0.0,
    "creatorNetAmount" DOUBLE PRECISION,
    "deliveryUrl" TEXT,
    "isOrderBump" BOOLEAN NOT NULL DEFAULT false,
    "parentOrderId" TEXT,
    "bumpReferenceId" TEXT,
    "affiliateCode" TEXT,
    "couponCode" TEXT,
    "discountAmount" DOUBLE PRECISION NOT NULL DEFAULT 0.0,
    "recoverySentAt" TIMESTAMP(3),
    "utmSource" TEXT,
    "utmMedium" TEXT,
    "utmCampaign" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DigitalOrder_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OAuthProviderConfig" (
    "id" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "displayNameAr" TEXT NOT NULL,
    "isEnabled" BOOLEAN NOT NULL DEFAULT false,
    "clientId" TEXT,
    "clientSecretEncrypted" TEXT,
    "extraConfig" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "OAuthProviderConfig_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "NfcCard" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "cardCode" TEXT NOT NULL,
    "isEnabled" BOOLEAN NOT NULL DEFAULT true,
    "cardTitle" TEXT NOT NULL,
    "cardSubtitle" TEXT,
    "material" TEXT NOT NULL DEFAULT 'matte_black',
    "orientation" TEXT NOT NULL DEFAULT 'horizontal',
    "accentColor" TEXT NOT NULL DEFAULT '#4edea3',
    "customBgColor" TEXT NOT NULL DEFAULT '#111827',
    "customTextColor" TEXT NOT NULL DEFAULT '#ffffff',
    "cardShape" TEXT NOT NULL DEFAULT 'rounded',
    "cardPattern" TEXT NOT NULL DEFAULT 'glow',
    "showAvatar" BOOLEAN NOT NULL DEFAULT true,
    "showNfcIcon" BOOLEAN NOT NULL DEFAULT true,
    "showQrOnBack" BOOLEAN NOT NULL DEFAULT true,
    "showBarcodeOnBack" BOOLEAN NOT NULL DEFAULT true,
    "targetMode" TEXT NOT NULL DEFAULT 'BIO_PAGE',
    "customTargetUrl" TEXT,
    "vcardPhone" TEXT,
    "vcardEmail" TEXT,
    "vcardCompany" TEXT,
    "qrForeground" TEXT NOT NULL DEFAULT '#0f172a',
    "qrBackground" TEXT NOT NULL DEFAULT '#ffffff',
    "barcodeValue" TEXT NOT NULL,
    "tapCount" INTEGER NOT NULL DEFAULT 0,
    "qrScanCount" INTEGER NOT NULL DEFAULT 0,
    "lastTappedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "NfcCard_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SystemNotification" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "type" "NotificationType" NOT NULL DEFAULT 'ANNOUNCEMENT',
    "color" TEXT NOT NULL DEFAULT '#6366f1',
    "bgColor" TEXT,
    "icon" TEXT,
    "position" "NotificationPosition" NOT NULL DEFAULT 'BOTTOM_LEFT',
    "target" "NotificationTarget" NOT NULL DEFAULT 'ALL',
    "actionLabel" TEXT,
    "actionUrl" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "priority" INTEGER NOT NULL DEFAULT 0,
    "autoDismissSeconds" INTEGER DEFAULT 10,
    "startsAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3),
    "viewCount" INTEGER NOT NULL DEFAULT 0,
    "clickCount" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SystemNotification_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ConsultationService" (
    "id" TEXT NOT NULL,
    "creatorId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "durationMinutes" INTEGER NOT NULL DEFAULT 30,
    "price" DOUBLE PRECISION NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'SAR',
    "meetingType" TEXT NOT NULL DEFAULT 'ONLINE',
    "meetingLocation" TEXT,
    "bufferMinutes" INTEGER NOT NULL DEFAULT 10,
    "intakePrompt" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ConsultationService_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AvailabilityRule" (
    "id" TEXT NOT NULL,
    "creatorId" TEXT NOT NULL,
    "dayOfWeek" INTEGER NOT NULL,
    "startTime" TEXT NOT NULL,
    "endTime" TEXT NOT NULL,
    "slotMinutes" INTEGER NOT NULL DEFAULT 30,
    "isActive" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "AvailabilityRule_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AvailabilityException" (
    "id" TEXT NOT NULL,
    "creatorId" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "reason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AvailabilityException_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AppointmentBooking" (
    "id" TEXT NOT NULL,
    "serviceId" TEXT NOT NULL,
    "creatorId" TEXT NOT NULL,
    "clientName" TEXT NOT NULL,
    "clientEmail" TEXT NOT NULL,
    "clientPhone" TEXT,
    "clientNotes" TEXT,
    "clientTimezone" TEXT NOT NULL DEFAULT 'Asia/Riyadh',
    "startTime" TIMESTAMP(3) NOT NULL,
    "endTime" TIMESTAMP(3) NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING_PAYMENT',
    "lockedUntil" TIMESTAMP(3),
    "paymentId" TEXT,
    "clientReferenceId" TEXT,
    "gatewayCode" TEXT,
    "isSandbox" BOOLEAN NOT NULL DEFAULT false,
    "amountPaid" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "platformCommission" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "gatewayFeeAmount" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "creatorNetAmount" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "bufferMinutes" INTEGER NOT NULL DEFAULT 0,
    "manageTokenHash" TEXT,
    "cancelReason" TEXT,
    "rescheduleCount" INTEGER NOT NULL DEFAULT 0,
    "meetingUrl" TEXT,
    "googleCalendarEventId" TEXT,
    "affiliateCode" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AppointmentBooking_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CreatorWebhookEndpoint" (
    "id" TEXT NOT NULL,
    "creatorId" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "secretEncrypted" TEXT NOT NULL,
    "events" TEXT[],
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CreatorWebhookEndpoint_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WebhookOutbox" (
    "id" TEXT NOT NULL,
    "endpointId" TEXT NOT NULL,
    "event" TEXT NOT NULL,
    "payload" JSONB NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "maxAttempts" INTEGER NOT NULL DEFAULT 5,
    "nextRetryAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lockedUntil" TIMESTAMP(3),
    "responseCode" INTEGER,
    "lastError" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WebhookOutbox_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AffiliateCommissionLog" (
    "id" TEXT NOT NULL,
    "referrerId" TEXT NOT NULL,
    "referredUserId" TEXT NOT NULL,
    "subscriptionId" TEXT NOT NULL,
    "invoiceId" TEXT NOT NULL,
    "planSlug" TEXT NOT NULL,
    "invoiceAmount" DOUBLE PRECISION NOT NULL,
    "commissionRate" DOUBLE PRECISION NOT NULL DEFAULT 20.0,
    "commissionAmount" DOUBLE PRECISION NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'SAR',
    "status" TEXT NOT NULL DEFAULT 'ESCROW',
    "escrowUntil" TIMESTAMP(3) NOT NULL,
    "clearedAt" TIMESTAMP(3),
    "paidAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AffiliateCommissionLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CreatorLedgerEntry" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "sourceType" TEXT NOT NULL,
    "sourceId" TEXT NOT NULL,
    "amount" DOUBLE PRECISION NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'SAR',
    "description" TEXT,
    "idempotencyKey" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CreatorLedgerEntry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "NfcCardOrder" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "cardId" TEXT,
    "designSnapshot" JSONB,
    "isSandbox" BOOLEAN NOT NULL DEFAULT false,
    "recipientName" TEXT NOT NULL,
    "phoneNumber" TEXT NOT NULL,
    "country" TEXT NOT NULL DEFAULT 'SA',
    "city" TEXT NOT NULL,
    "district" TEXT,
    "streetAddress" TEXT NOT NULL,
    "postalCode" TEXT,
    "carrier" TEXT NOT NULL DEFAULT 'SMSA',
    "trackingNumber" TEXT,
    "status" "NfcOrderStatus" NOT NULL DEFAULT 'PENDING_PAYMENT',
    "amountTotal" DOUBLE PRECISION NOT NULL DEFAULT 99.0,
    "shippingCost" DOUBLE PRECISION NOT NULL DEFAULT 25.0,
    "currency" TEXT NOT NULL DEFAULT 'SAR',
    "gatewayCode" TEXT,
    "paymentTxId" TEXT,
    "paidAt" TIMESTAMP(3),
    "shippedAt" TIMESTAMP(3),
    "deliveredAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "NfcCardOrder_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CreatorCalendarIntegration" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "provider" TEXT NOT NULL DEFAULT 'GOOGLE',
    "email" TEXT,
    "accessToken" TEXT,
    "refreshToken" TEXT,
    "expiresAt" TIMESTAMP(3),
    "syncEnabled" BOOLEAN NOT NULL DEFAULT true,
    "autoCreateEvent" BOOLEAN NOT NULL DEFAULT true,
    "lastSyncedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CreatorCalendarIntegration_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SocialAutoDmRule" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "platform" TEXT NOT NULL DEFAULT 'INSTAGRAM',
    "triggerKeyword" TEXT NOT NULL,
    "replyMessage" TEXT NOT NULL,
    "targetType" TEXT NOT NULL DEFAULT 'BIO',
    "targetId" TEXT,
    "customUrl" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "triggerCount" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SocialAutoDmRule_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SocialAutoDmLog" (
    "id" TEXT NOT NULL,
    "ruleId" TEXT NOT NULL,
    "recipientHandle" TEXT NOT NULL,
    "platform" TEXT NOT NULL,
    "triggerKeyword" TEXT NOT NULL,
    "messageSent" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'SENT',
    "errorReason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SocialAutoDmLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CreatorAffiliateProgram" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "isEnabled" BOOLEAN NOT NULL DEFAULT true,
    "defaultCommissionRate" DOUBLE PRECISION NOT NULL DEFAULT 20.0,
    "cookieDurationDays" INTEGER NOT NULL DEFAULT 30,
    "allowSelfReferrals" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CreatorAffiliateProgram_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AffiliateLink" (
    "id" TEXT NOT NULL,
    "programId" TEXT NOT NULL,
    "affiliateUserId" TEXT NOT NULL,
    "affiliateCode" TEXT NOT NULL,
    "targetType" TEXT NOT NULL DEFAULT 'BIO',
    "targetId" TEXT,
    "customRate" DOUBLE PRECISION,
    "clicksCount" INTEGER NOT NULL DEFAULT 0,
    "conversionsCount" INTEGER NOT NULL DEFAULT 0,
    "totalEarnedSar" DOUBLE PRECISION NOT NULL DEFAULT 0.0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AffiliateLink_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AffiliateConversion" (
    "id" TEXT NOT NULL,
    "linkId" TEXT NOT NULL,
    "orderId" TEXT,
    "bookingId" TEXT,
    "grossAmount" DOUBLE PRECISION NOT NULL,
    "commissionRate" DOUBLE PRECISION NOT NULL,
    "commissionAmount" DOUBLE PRECISION NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'SAR',
    "status" TEXT NOT NULL DEFAULT 'APPROVED',
    "sariePayoutRef" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AffiliateConversion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WebPushSubscription" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "endpoint" TEXT NOT NULL,
    "p256dhKey" TEXT NOT NULL,
    "authKey" TEXT NOT NULL,
    "userAgent" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WebPushSubscription_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CourseModule" (
    "id" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CourseModule_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CourseLesson" (
    "id" TEXT NOT NULL,
    "moduleId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "videoUrl" TEXT,
    "contentMarkdown" TEXT,
    "durationMinutes" INTEGER NOT NULL DEFAULT 5,
    "position" INTEGER NOT NULL DEFAULT 0,
    "isFreePreview" BOOLEAN NOT NULL DEFAULT false,
    "attachmentUrl" TEXT,
    "quizJson" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CourseLesson_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CourseEnrollment" (
    "id" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "buyerEmail" TEXT NOT NULL,
    "orderId" TEXT,
    "accessTokenHash" TEXT NOT NULL,
    "completedLessonIds" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "autoRenew" BOOLEAN NOT NULL DEFAULT false,
    "expiresAt" TIMESTAMP(3),
    "renewalReminderSentAt" TIMESTAMP(3),
    "providerSubscriptionId" TEXT,
    "providerCustomerId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CourseEnrollment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AudienceCustomer" (
    "id" TEXT NOT NULL,
    "creatorId" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "name" TEXT,
    "phone" TEXT,
    "tags" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "totalSpent" DOUBLE PRECISION NOT NULL DEFAULT 0.0,
    "ordersCount" INTEGER NOT NULL DEFAULT 0,
    "bookingsCount" INTEGER NOT NULL DEFAULT 0,
    "lastInteractionAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AudienceCustomer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CreatorCoupon" (
    "id" TEXT NOT NULL,
    "creatorId" TEXT NOT NULL,
    "productId" TEXT,
    "code" TEXT NOT NULL,
    "discountType" TEXT NOT NULL DEFAULT 'PERCENT',
    "discountValue" DOUBLE PRECISION NOT NULL,
    "maxUses" INTEGER,
    "usedCount" INTEGER NOT NULL DEFAULT 0,
    "expiresAt" TIMESTAMP(3),
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CreatorCoupon_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProductReview" (
    "id" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "creatorId" TEXT NOT NULL,
    "orderId" TEXT,
    "buyerEmail" TEXT NOT NULL,
    "buyerName" TEXT NOT NULL,
    "rating" INTEGER NOT NULL,
    "comment" TEXT NOT NULL,
    "isVerified" BOOLEAN NOT NULL DEFAULT true,
    "isPublished" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProductReview_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EmailDripStep" (
    "id" TEXT NOT NULL,
    "creatorId" TEXT NOT NULL,
    "delayDays" INTEGER NOT NULL,
    "subject" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "EmailDripStep_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EmailDripDispatchLog" (
    "id" TEXT NOT NULL,
    "stepId" TEXT NOT NULL,
    "subscriberId" TEXT NOT NULL,
    "sentAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EmailDripDispatchLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CourseCertificate" (
    "id" TEXT NOT NULL,
    "certificateCode" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "enrollmentId" TEXT NOT NULL,
    "studentEmail" TEXT NOT NULL,
    "studentName" TEXT,
    "courseTitle" TEXT NOT NULL,
    "issuedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CourseCertificate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PlatformSetting" (
    "id" TEXT NOT NULL DEFAULT 'global',
    "siteName" TEXT NOT NULL DEFAULT 'AN LINKS',
    "supportEmail" TEXT NOT NULL DEFAULT 'support@anlinks.dev',
    "canonicalDomain" TEXT NOT NULL DEFAULT 'anlinks.dev',
    "maintenanceMode" BOOLEAN NOT NULL DEFAULT false,
    "maintenanceMessage" TEXT NOT NULL DEFAULT 'المنصة قيد الصيانة المجدولة لتحسين الأداء، سنعود خلال دقائق.',
    "allowRegistration" BOOLEAN NOT NULL DEFAULT true,
    "rateLimitMaxAttempts" INTEGER NOT NULL DEFAULT 10,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PlatformSetting_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE UNIQUE INDEX "User_username_key" ON "User"("username");

-- CreateIndex
CREATE UNIQUE INDEX "User_referralCode_key" ON "User"("referralCode");

-- CreateIndex
CREATE UNIQUE INDEX "Profile_userId_key" ON "Profile"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "Profile_customDomain_key" ON "Profile"("customDomain");

-- CreateIndex
CREATE UNIQUE INDEX "Platform_slug_key" ON "Platform"("slug");

-- CreateIndex
CREATE INDEX "Platform_category_isEnabled_idx" ON "Platform"("category", "isEnabled");

-- CreateIndex
CREATE INDEX "Platform_sortOrder_idx" ON "Platform"("sortOrder");

-- CreateIndex
CREATE INDEX "Link_userId_position_idx" ON "Link"("userId", "position");

-- CreateIndex
CREATE INDEX "Link_platformId_idx" ON "Link"("platformId");

-- CreateIndex
CREATE INDEX "Link_isActive_isArchived_idx" ON "Link"("isActive", "isArchived");

-- CreateIndex
CREATE INDEX "SocialLink_userId_position_idx" ON "SocialLink"("userId", "position");

-- CreateIndex
CREATE INDEX "SocialLink_platformId_idx" ON "SocialLink"("platformId");

-- CreateIndex
CREATE INDEX "LinkClick_linkId_createdAt_idx" ON "LinkClick"("linkId", "createdAt");

-- CreateIndex
CREATE INDEX "LinkClick_platformId_createdAt_idx" ON "LinkClick"("platformId", "createdAt");

-- CreateIndex
CREATE INDEX "LinkClick_device_idx" ON "LinkClick"("device");

-- CreateIndex
CREATE INDEX "LinkClick_country_idx" ON "LinkClick"("country");

-- CreateIndex
CREATE INDEX "LinkClick_createdAt_idx" ON "LinkClick"("createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "DailyLinkStat_linkId_date_key" ON "DailyLinkStat"("linkId", "date");

-- CreateIndex
CREATE UNIQUE INDEX "DailyProfileStat_username_date_key" ON "DailyProfileStat"("username", "date");

-- CreateIndex
CREATE UNIQUE INDEX "UserSession_sessionToken_key" ON "UserSession"("sessionToken");

-- CreateIndex
CREATE INDEX "UserSession_userId_isActive_idx" ON "UserSession"("userId", "isActive");

-- CreateIndex
CREATE UNIQUE INDEX "PaymentGateway_code_key" ON "PaymentGateway"("code");

-- CreateIndex
CREATE UNIQUE INDEX "SubscriptionPlan_slug_key" ON "SubscriptionPlan"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "PlanPrice_planId_currency_billingCycle_key" ON "PlanPrice"("planId", "currency", "billingCycle");

-- CreateIndex
CREATE UNIQUE INDEX "PlanQuota_planId_key" ON "PlanQuota"("planId");

-- CreateIndex
CREATE UNIQUE INDEX "PromotionCoupon_code_key" ON "PromotionCoupon"("code");

-- CreateIndex
CREATE UNIQUE INDEX "UserSubscription_userId_key" ON "UserSubscription"("userId");

-- CreateIndex
CREATE INDEX "UserSubscription_userId_status_idx" ON "UserSubscription"("userId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "FinancialInvoice_invoiceNumber_key" ON "FinancialInvoice"("invoiceNumber");

-- CreateIndex
CREATE UNIQUE INDEX "FinancialInvoice_clientReferenceId_key" ON "FinancialInvoice"("clientReferenceId");

-- CreateIndex
CREATE INDEX "FinancialInvoice_userId_createdAt_idx" ON "FinancialInvoice"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "FinancialInvoice_gatewayTxId_idx" ON "FinancialInvoice"("gatewayTxId");

-- CreateIndex
CREATE INDEX "FinancialInvoice_status_idx" ON "FinancialInvoice"("status");

-- CreateIndex
CREATE INDEX "FinancialInvoice_status_createdAt_idx" ON "FinancialInvoice"("status", "createdAt");

-- CreateIndex
CREATE INDEX "FinancialAuditLog_adminId_idx" ON "FinancialAuditLog"("adminId");

-- CreateIndex
CREATE INDEX "FinancialAuditLog_entity_entityId_idx" ON "FinancialAuditLog"("entity", "entityId");

-- CreateIndex
CREATE UNIQUE INDEX "CreatorPayoutProfile_userId_key" ON "CreatorPayoutProfile"("userId");

-- CreateIndex
CREATE INDEX "PayoutRequest_userId_status_idx" ON "PayoutRequest"("userId", "status");

-- CreateIndex
CREATE INDEX "PayoutRequest_status_requestedAt_idx" ON "PayoutRequest"("status", "requestedAt");

-- CreateIndex
CREATE UNIQUE INDEX "UserTwoFactorAuth_userId_key" ON "UserTwoFactorAuth"("userId");

-- CreateIndex
CREATE INDEX "SecurityAuditLog_userId_createdAt_idx" ON "SecurityAuditLog"("userId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "PasswordResetToken_token_key" ON "PasswordResetToken"("token");

-- CreateIndex
CREATE INDEX "PasswordResetToken_email_idx" ON "PasswordResetToken"("email");

-- CreateIndex
CREATE UNIQUE INDEX "EmailVerificationToken_token_key" ON "EmailVerificationToken"("token");

-- CreateIndex
CREATE INDEX "EmailVerificationToken_email_idx" ON "EmailVerificationToken"("email");

-- CreateIndex
CREATE INDEX "CreatorSubscriber_creatorId_createdAt_idx" ON "CreatorSubscriber"("creatorId", "createdAt");

-- CreateIndex
CREATE INDEX "CreatorSubscriber_creatorId_status_idx" ON "CreatorSubscriber"("creatorId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "CreatorSubscriber_creatorId_email_key" ON "CreatorSubscriber"("creatorId", "email");

-- CreateIndex
CREATE INDEX "NewsletterBroadcast_creatorId_createdAt_idx" ON "NewsletterBroadcast"("creatorId", "createdAt");

-- CreateIndex
CREATE INDEX "DigitalProduct_creatorId_isActive_idx" ON "DigitalProduct"("creatorId", "isActive");

-- CreateIndex
CREATE UNIQUE INDEX "DigitalOrder_clientReferenceId_key" ON "DigitalOrder"("clientReferenceId");

-- CreateIndex
CREATE INDEX "DigitalOrder_creatorId_createdAt_idx" ON "DigitalOrder"("creatorId", "createdAt");

-- CreateIndex
CREATE INDEX "DigitalOrder_productId_idx" ON "DigitalOrder"("productId");

-- CreateIndex
CREATE INDEX "DigitalOrder_parentOrderId_idx" ON "DigitalOrder"("parentOrderId");

-- CreateIndex
CREATE INDEX "DigitalOrder_status_createdAt_idx" ON "DigitalOrder"("status", "createdAt");

-- CreateIndex
CREATE INDEX "DigitalOrder_gatewayTxId_idx" ON "DigitalOrder"("gatewayTxId");

-- CreateIndex
CREATE INDEX "DigitalOrder_buyerEmail_status_idx" ON "DigitalOrder"("buyerEmail", "status");

-- CreateIndex
CREATE UNIQUE INDEX "OAuthProviderConfig_provider_key" ON "OAuthProviderConfig"("provider");

-- CreateIndex
CREATE UNIQUE INDEX "NfcCard_userId_key" ON "NfcCard"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "NfcCard_cardCode_key" ON "NfcCard"("cardCode");

-- CreateIndex
CREATE INDEX "NfcCard_cardCode_idx" ON "NfcCard"("cardCode");

-- CreateIndex
CREATE INDEX "SystemNotification_isActive_target_startsAt_expiresAt_idx" ON "SystemNotification"("isActive", "target", "startsAt", "expiresAt");

-- CreateIndex
CREATE INDEX "ConsultationService_creatorId_isActive_idx" ON "ConsultationService"("creatorId", "isActive");

-- CreateIndex
CREATE INDEX "AvailabilityRule_creatorId_dayOfWeek_idx" ON "AvailabilityRule"("creatorId", "dayOfWeek");

-- CreateIndex
CREATE INDEX "AvailabilityException_creatorId_date_idx" ON "AvailabilityException"("creatorId", "date");

-- CreateIndex
CREATE UNIQUE INDEX "AvailabilityException_creatorId_date_key" ON "AvailabilityException"("creatorId", "date");

-- CreateIndex
CREATE UNIQUE INDEX "AppointmentBooking_paymentId_key" ON "AppointmentBooking"("paymentId");

-- CreateIndex
CREATE UNIQUE INDEX "AppointmentBooking_clientReferenceId_key" ON "AppointmentBooking"("clientReferenceId");

-- CreateIndex
CREATE UNIQUE INDEX "AppointmentBooking_manageTokenHash_key" ON "AppointmentBooking"("manageTokenHash");

-- CreateIndex
CREATE INDEX "AppointmentBooking_creatorId_startTime_endTime_idx" ON "AppointmentBooking"("creatorId", "startTime", "endTime");

-- CreateIndex
CREATE INDEX "AppointmentBooking_status_lockedUntil_idx" ON "AppointmentBooking"("status", "lockedUntil");

-- CreateIndex
CREATE INDEX "AppointmentBooking_status_startTime_idx" ON "AppointmentBooking"("status", "startTime");

-- CreateIndex
CREATE INDEX "AppointmentBooking_createdAt_idx" ON "AppointmentBooking"("createdAt");

-- CreateIndex
CREATE INDEX "CreatorWebhookEndpoint_creatorId_isActive_idx" ON "CreatorWebhookEndpoint"("creatorId", "isActive");

-- CreateIndex
CREATE INDEX "WebhookOutbox_status_nextRetryAt_idx" ON "WebhookOutbox"("status", "nextRetryAt");

-- CreateIndex
CREATE INDEX "WebhookOutbox_status_lockedUntil_idx" ON "WebhookOutbox"("status", "lockedUntil");

-- CreateIndex
CREATE UNIQUE INDEX "AffiliateCommissionLog_invoiceId_key" ON "AffiliateCommissionLog"("invoiceId");

-- CreateIndex
CREATE INDEX "AffiliateCommissionLog_referrerId_status_idx" ON "AffiliateCommissionLog"("referrerId", "status");

-- CreateIndex
CREATE INDEX "AffiliateCommissionLog_escrowUntil_idx" ON "AffiliateCommissionLog"("escrowUntil");

-- CreateIndex
CREATE UNIQUE INDEX "CreatorLedgerEntry_idempotencyKey_key" ON "CreatorLedgerEntry"("idempotencyKey");

-- CreateIndex
CREATE INDEX "CreatorLedgerEntry_userId_createdAt_idx" ON "CreatorLedgerEntry"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "CreatorLedgerEntry_sourceType_sourceId_idx" ON "CreatorLedgerEntry"("sourceType", "sourceId");

-- CreateIndex
CREATE INDEX "NfcCardOrder_userId_createdAt_idx" ON "NfcCardOrder"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "NfcCardOrder_status_idx" ON "NfcCardOrder"("status");

-- CreateIndex
CREATE INDEX "NfcCardOrder_trackingNumber_idx" ON "NfcCardOrder"("trackingNumber");

-- CreateIndex
CREATE UNIQUE INDEX "CreatorCalendarIntegration_userId_key" ON "CreatorCalendarIntegration"("userId");

-- CreateIndex
CREATE INDEX "CreatorCalendarIntegration_userId_idx" ON "CreatorCalendarIntegration"("userId");

-- CreateIndex
CREATE INDEX "SocialAutoDmRule_userId_platform_isActive_idx" ON "SocialAutoDmRule"("userId", "platform", "isActive");

-- CreateIndex
CREATE INDEX "SocialAutoDmRule_triggerKeyword_idx" ON "SocialAutoDmRule"("triggerKeyword");

-- CreateIndex
CREATE INDEX "SocialAutoDmLog_ruleId_createdAt_idx" ON "SocialAutoDmLog"("ruleId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "CreatorAffiliateProgram_userId_key" ON "CreatorAffiliateProgram"("userId");

-- CreateIndex
CREATE INDEX "CreatorAffiliateProgram_userId_isEnabled_idx" ON "CreatorAffiliateProgram"("userId", "isEnabled");

-- CreateIndex
CREATE UNIQUE INDEX "AffiliateLink_affiliateCode_key" ON "AffiliateLink"("affiliateCode");

-- CreateIndex
CREATE INDEX "AffiliateLink_affiliateCode_idx" ON "AffiliateLink"("affiliateCode");

-- CreateIndex
CREATE INDEX "AffiliateLink_affiliateUserId_idx" ON "AffiliateLink"("affiliateUserId");

-- CreateIndex
CREATE INDEX "AffiliateLink_programId_isActive_idx" ON "AffiliateLink"("programId", "isActive");

-- CreateIndex
CREATE INDEX "AffiliateConversion_linkId_createdAt_idx" ON "AffiliateConversion"("linkId", "createdAt");

-- CreateIndex
CREATE INDEX "AffiliateConversion_status_idx" ON "AffiliateConversion"("status");

-- CreateIndex
CREATE UNIQUE INDEX "AffiliateConversion_linkId_orderId_key" ON "AffiliateConversion"("linkId", "orderId");

-- CreateIndex
CREATE UNIQUE INDEX "AffiliateConversion_linkId_bookingId_key" ON "AffiliateConversion"("linkId", "bookingId");

-- CreateIndex
CREATE UNIQUE INDEX "WebPushSubscription_endpoint_key" ON "WebPushSubscription"("endpoint");

-- CreateIndex
CREATE INDEX "WebPushSubscription_userId_idx" ON "WebPushSubscription"("userId");

-- CreateIndex
CREATE INDEX "CourseModule_productId_position_idx" ON "CourseModule"("productId", "position");

-- CreateIndex
CREATE INDEX "CourseLesson_moduleId_position_idx" ON "CourseLesson"("moduleId", "position");

-- CreateIndex
CREATE UNIQUE INDEX "CourseEnrollment_accessTokenHash_key" ON "CourseEnrollment"("accessTokenHash");

-- CreateIndex
CREATE INDEX "CourseEnrollment_productId_status_idx" ON "CourseEnrollment"("productId", "status");

-- CreateIndex
CREATE INDEX "CourseEnrollment_status_expiresAt_idx" ON "CourseEnrollment"("status", "expiresAt");

-- CreateIndex
CREATE UNIQUE INDEX "CourseEnrollment_productId_buyerEmail_key" ON "CourseEnrollment"("productId", "buyerEmail");

-- CreateIndex
CREATE INDEX "AudienceCustomer_creatorId_totalSpent_idx" ON "AudienceCustomer"("creatorId", "totalSpent");

-- CreateIndex
CREATE INDEX "AudienceCustomer_creatorId_lastInteractionAt_idx" ON "AudienceCustomer"("creatorId", "lastInteractionAt");

-- CreateIndex
CREATE UNIQUE INDEX "AudienceCustomer_creatorId_email_key" ON "AudienceCustomer"("creatorId", "email");

-- CreateIndex
CREATE INDEX "CreatorCoupon_creatorId_isActive_idx" ON "CreatorCoupon"("creatorId", "isActive");

-- CreateIndex
CREATE UNIQUE INDEX "CreatorCoupon_creatorId_code_key" ON "CreatorCoupon"("creatorId", "code");

-- CreateIndex
CREATE INDEX "ProductReview_productId_isPublished_idx" ON "ProductReview"("productId", "isPublished");

-- CreateIndex
CREATE INDEX "ProductReview_creatorId_idx" ON "ProductReview"("creatorId");

-- CreateIndex
CREATE UNIQUE INDEX "ProductReview_productId_buyerEmail_key" ON "ProductReview"("productId", "buyerEmail");

-- CreateIndex
CREATE INDEX "EmailDripStep_creatorId_isActive_delayDays_idx" ON "EmailDripStep"("creatorId", "isActive", "delayDays");

-- CreateIndex
CREATE INDEX "EmailDripDispatchLog_subscriberId_idx" ON "EmailDripDispatchLog"("subscriberId");

-- CreateIndex
CREATE UNIQUE INDEX "EmailDripDispatchLog_stepId_subscriberId_key" ON "EmailDripDispatchLog"("stepId", "subscriberId");

-- CreateIndex
CREATE UNIQUE INDEX "CourseCertificate_certificateCode_key" ON "CourseCertificate"("certificateCode");

-- CreateIndex
CREATE INDEX "CourseCertificate_certificateCode_idx" ON "CourseCertificate"("certificateCode");

-- CreateIndex
CREATE INDEX "CourseCertificate_enrollmentId_idx" ON "CourseCertificate"("enrollmentId");

-- CreateIndex
CREATE UNIQUE INDEX "CourseCertificate_productId_studentEmail_key" ON "CourseCertificate"("productId", "studentEmail");

-- AddForeignKey
ALTER TABLE "User" ADD CONSTRAINT "User_referredById_fkey" FOREIGN KEY ("referredById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Profile" ADD CONSTRAINT "Profile_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Link" ADD CONSTRAINT "Link_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Link" ADD CONSTRAINT "Link_platformId_fkey" FOREIGN KEY ("platformId") REFERENCES "Platform"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SocialLink" ADD CONSTRAINT "SocialLink_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SocialLink" ADD CONSTRAINT "SocialLink_platformId_fkey" FOREIGN KEY ("platformId") REFERENCES "Platform"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LinkClick" ADD CONSTRAINT "LinkClick_linkId_fkey" FOREIGN KEY ("linkId") REFERENCES "Link"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LinkClick" ADD CONSTRAINT "LinkClick_platformId_fkey" FOREIGN KEY ("platformId") REFERENCES "Platform"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DailyLinkStat" ADD CONSTRAINT "DailyLinkStat_linkId_fkey" FOREIGN KEY ("linkId") REFERENCES "Link"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UserSession" ADD CONSTRAINT "UserSession_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PlanPrice" ADD CONSTRAINT "PlanPrice_planId_fkey" FOREIGN KEY ("planId") REFERENCES "SubscriptionPlan"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PlanQuota" ADD CONSTRAINT "PlanQuota_planId_fkey" FOREIGN KEY ("planId") REFERENCES "SubscriptionPlan"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UserSubscription" ADD CONSTRAINT "UserSubscription_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UserSubscription" ADD CONSTRAINT "UserSubscription_planId_fkey" FOREIGN KEY ("planId") REFERENCES "SubscriptionPlan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinancialInvoice" ADD CONSTRAINT "FinancialInvoice_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinancialAuditLog" ADD CONSTRAINT "FinancialAuditLog_adminId_fkey" FOREIGN KEY ("adminId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CreatorPayoutProfile" ADD CONSTRAINT "CreatorPayoutProfile_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PayoutRequest" ADD CONSTRAINT "PayoutRequest_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UserTwoFactorAuth" ADD CONSTRAINT "UserTwoFactorAuth_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SecurityAuditLog" ADD CONSTRAINT "SecurityAuditLog_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CreatorSubscriber" ADD CONSTRAINT "CreatorSubscriber_creatorId_fkey" FOREIGN KEY ("creatorId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NewsletterBroadcast" ADD CONSTRAINT "NewsletterBroadcast_creatorId_fkey" FOREIGN KEY ("creatorId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DigitalProduct" ADD CONSTRAINT "DigitalProduct_creatorId_fkey" FOREIGN KEY ("creatorId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DigitalOrder" ADD CONSTRAINT "DigitalOrder_productId_fkey" FOREIGN KEY ("productId") REFERENCES "DigitalProduct"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DigitalOrder" ADD CONSTRAINT "DigitalOrder_creatorId_fkey" FOREIGN KEY ("creatorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NfcCard" ADD CONSTRAINT "NfcCard_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ConsultationService" ADD CONSTRAINT "ConsultationService_creatorId_fkey" FOREIGN KEY ("creatorId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AvailabilityRule" ADD CONSTRAINT "AvailabilityRule_creatorId_fkey" FOREIGN KEY ("creatorId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AvailabilityException" ADD CONSTRAINT "AvailabilityException_creatorId_fkey" FOREIGN KEY ("creatorId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AppointmentBooking" ADD CONSTRAINT "AppointmentBooking_serviceId_fkey" FOREIGN KEY ("serviceId") REFERENCES "ConsultationService"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AppointmentBooking" ADD CONSTRAINT "AppointmentBooking_creatorId_fkey" FOREIGN KEY ("creatorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CreatorWebhookEndpoint" ADD CONSTRAINT "CreatorWebhookEndpoint_creatorId_fkey" FOREIGN KEY ("creatorId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WebhookOutbox" ADD CONSTRAINT "WebhookOutbox_endpointId_fkey" FOREIGN KEY ("endpointId") REFERENCES "CreatorWebhookEndpoint"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AffiliateCommissionLog" ADD CONSTRAINT "AffiliateCommissionLog_referrerId_fkey" FOREIGN KEY ("referrerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AffiliateCommissionLog" ADD CONSTRAINT "AffiliateCommissionLog_referredUserId_fkey" FOREIGN KEY ("referredUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CreatorLedgerEntry" ADD CONSTRAINT "CreatorLedgerEntry_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NfcCardOrder" ADD CONSTRAINT "NfcCardOrder_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NfcCardOrder" ADD CONSTRAINT "NfcCardOrder_cardId_fkey" FOREIGN KEY ("cardId") REFERENCES "NfcCard"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CreatorCalendarIntegration" ADD CONSTRAINT "CreatorCalendarIntegration_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SocialAutoDmRule" ADD CONSTRAINT "SocialAutoDmRule_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SocialAutoDmLog" ADD CONSTRAINT "SocialAutoDmLog_ruleId_fkey" FOREIGN KEY ("ruleId") REFERENCES "SocialAutoDmRule"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CreatorAffiliateProgram" ADD CONSTRAINT "CreatorAffiliateProgram_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AffiliateLink" ADD CONSTRAINT "AffiliateLink_programId_fkey" FOREIGN KEY ("programId") REFERENCES "CreatorAffiliateProgram"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AffiliateLink" ADD CONSTRAINT "AffiliateLink_affiliateUserId_fkey" FOREIGN KEY ("affiliateUserId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AffiliateConversion" ADD CONSTRAINT "AffiliateConversion_linkId_fkey" FOREIGN KEY ("linkId") REFERENCES "AffiliateLink"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WebPushSubscription" ADD CONSTRAINT "WebPushSubscription_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CourseModule" ADD CONSTRAINT "CourseModule_productId_fkey" FOREIGN KEY ("productId") REFERENCES "DigitalProduct"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CourseLesson" ADD CONSTRAINT "CourseLesson_moduleId_fkey" FOREIGN KEY ("moduleId") REFERENCES "CourseModule"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CourseEnrollment" ADD CONSTRAINT "CourseEnrollment_productId_fkey" FOREIGN KEY ("productId") REFERENCES "DigitalProduct"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AudienceCustomer" ADD CONSTRAINT "AudienceCustomer_creatorId_fkey" FOREIGN KEY ("creatorId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CreatorCoupon" ADD CONSTRAINT "CreatorCoupon_creatorId_fkey" FOREIGN KEY ("creatorId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CreatorCoupon" ADD CONSTRAINT "CreatorCoupon_productId_fkey" FOREIGN KEY ("productId") REFERENCES "DigitalProduct"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProductReview" ADD CONSTRAINT "ProductReview_productId_fkey" FOREIGN KEY ("productId") REFERENCES "DigitalProduct"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProductReview" ADD CONSTRAINT "ProductReview_creatorId_fkey" FOREIGN KEY ("creatorId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmailDripStep" ADD CONSTRAINT "EmailDripStep_creatorId_fkey" FOREIGN KEY ("creatorId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmailDripDispatchLog" ADD CONSTRAINT "EmailDripDispatchLog_stepId_fkey" FOREIGN KEY ("stepId") REFERENCES "EmailDripStep"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmailDripDispatchLog" ADD CONSTRAINT "EmailDripDispatchLog_subscriberId_fkey" FOREIGN KEY ("subscriberId") REFERENCES "CreatorSubscriber"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CourseCertificate" ADD CONSTRAINT "CourseCertificate_productId_fkey" FOREIGN KEY ("productId") REFERENCES "DigitalProduct"("id") ON DELETE CASCADE ON UPDATE CASCADE;

