-- AlterTable
ALTER TABLE "User" ADD COLUMN "preferredLocale" TEXT NOT NULL DEFAULT 'ar';

-- AlterTable
ALTER TABLE "CreatorSubscriber" ADD COLUMN "preferredLocale" TEXT NOT NULL DEFAULT 'ar';

-- AlterTable
ALTER TABLE "DigitalOrder" ADD COLUMN "preferredLocale" TEXT NOT NULL DEFAULT 'ar';

-- AlterTable
ALTER TABLE "AppointmentBooking" ADD COLUMN "preferredLocale" TEXT NOT NULL DEFAULT 'ar';
