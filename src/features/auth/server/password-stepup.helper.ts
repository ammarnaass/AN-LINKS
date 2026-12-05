import { prisma } from "@/shared/db";
import { verifyPassword } from "@/shared/lib/password";

export class PasswordStepUpError extends Error {
  status: number;

  constructor(message: string, status = 403) {
    super(message);
    this.name = "PasswordStepUpError";
    this.status = status;
  }
}

/**
 * Verifies the user's current password for sensitive account actions (email or IBAN change).
 * OAuth-only accounts without a local `passwordHash` pass without password step-up.
 */
export async function requirePasswordStepUp(
  userId: string,
  currentPassword?: unknown,
  existingPasswordHash?: string | null
): Promise<{ verified: boolean; hasPassword: boolean }> {
  let passwordHash = existingPasswordHash;
  if (passwordHash === undefined) {
    const user = await prisma.user?.findUnique?.({
      where: { id: userId },
      select: { id: true, passwordHash: true },
    });
    passwordHash = user?.passwordHash ?? null;
  }

  if (!passwordHash) {
    return { verified: true, hasPassword: false };
  }

  if (typeof currentPassword !== "string" || !currentPassword) {
    throw new PasswordStepUpError("يرجى إدخال كلمة المرور الحالية لتأكيد هذا الإجراء", 400);
  }

  if (currentPassword.length > 128) {
    throw new PasswordStepUpError("كلمة المرور الحالية غير صحيحة", 403);
  }

  const ok = await verifyPassword(currentPassword, passwordHash);
  if (!ok) {
    throw new PasswordStepUpError("كلمة المرور الحالية غير صحيحة", 403);
  }

  return { verified: true, hasPassword: true };
}
