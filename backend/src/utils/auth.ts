import bcrypt from 'bcryptjs';

const BCRYPT_ROUNDS = 10;

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, BCRYPT_ROUNDS);
}

export async function verifyPassword(password: string, passwordInDB: string): Promise<boolean> {
  // Backward-compatible path for legacy plain-text rows.
  if (!passwordInDB.startsWith('$2')) {
    return password === passwordInDB;
  }
  return bcrypt.compare(password, passwordInDB);
}

