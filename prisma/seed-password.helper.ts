import bcrypt from "bcryptjs";

/** Hashes a seed account password with the project's standard bcrypt cost. */
export async function hashSeedPassword(password: string): Promise<string> {
  const salt = await bcrypt.genSalt(10);
  return bcrypt.hash(password, salt);
}
