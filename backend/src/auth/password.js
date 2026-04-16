import bcrypt from 'bcryptjs';

const BCRYPT_COST = 12;

export async function hashPassword(plain) {
  return bcrypt.hash(plain, BCRYPT_COST);
}

export function checkPassword(hash, plain) {
  return bcrypt.compare(plain, hash);
}
