/**
 * Password hashing using Web Crypto API (Cloudflare Workers compatible).
 *
 * Uses PBKDF2 with:
 * - 100,000 iterations (Cloudflare Workers max; compensated by pepper)
 * - SHA-256 hash function
 * - 16-byte random salt per user
 * - Pepper from JWT_SECRET environment variable
 *
 * Stored format: `$pbkdf2-sha256$100000$<base64-salt>$<base64-hash>`
 */

const ITERATIONS = 100_000;
const HASH_ALGORITHM = 'SHA-256';
const SALT_BYTES = 16;
const KEY_BYTES = 32;

/**
 * Hash a password with a random salt and pepper.
 * Returns a self-describing string that includes algorithm, iterations, salt, and hash.
 */
export async function hashPassword(password: string, pepper: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(SALT_BYTES));
  const pepperedPassword = password + pepper;

  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(pepperedPassword),
    'PBKDF2',
    false,
    ['deriveBits'],
  );

  const derivedBits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: salt as BufferSource,
      iterations: ITERATIONS,
      hash: HASH_ALGORITHM,
    },
    keyMaterial,
    KEY_BYTES * 8,
  );

  const hashArray = new Uint8Array(derivedBits);
  const saltB64 = uint8ToBase64(salt);
  const hashB64 = uint8ToBase64(hashArray);

  return `$pbkdf2-sha256$${ITERATIONS}$${saltB64}$${hashB64}`;
}

/**
 * Verify a password against a stored hash string.
 */
export async function verifyPassword(password: string, stored: string, pepper: string): Promise<boolean> {
  const parts = stored.split('$').filter(Boolean);
  // Expected: ['pbkdf2-sha256', '600000', '<salt>', '<hash>']
  if (parts.length !== 4 || parts[0] !== 'pbkdf2-sha256') {
    return false;
  }

  const iterations = parseInt(parts[1], 10);
  const salt = base64ToUint8(parts[2]);
  const expectedHash = base64ToUint8(parts[3]);

  if (isNaN(iterations) || salt.length === 0 || expectedHash.length === 0) {
    return false;
  }

  const pepperedPassword = password + pepper;

  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(pepperedPassword),
    'PBKDF2',
    false,
    ['deriveBits'],
  );

  const derivedBits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: salt as BufferSource,
      iterations,
      hash: HASH_ALGORITHM,
    },
    keyMaterial,
    KEY_BYTES * 8,
  );

  const actualHash = new Uint8Array(derivedBits);

  // Constant-time comparison to prevent timing attacks
  return timingSafeEqual(actualHash, expectedHash);
}

/**
 * Constant-time comparison of two byte arrays.
 * Prevents timing attacks on password verification.
 */
function timingSafeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let result = 0;
  for (let i = 0; i < a.length; i++) {
    result |= a[i] ^ b[i];
  }
  return result === 0;
}

/** Convert Uint8Array to URL-safe base64 string */
function uint8ToBase64(arr: Uint8Array): string {
  const binary = Array.from(arr).map((b) => String.fromCharCode(b)).join('');
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** Convert URL-safe base64 string to Uint8Array */
function base64ToUint8(str: string): Uint8Array {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/');
  const padding = padded.length % 4 === 0 ? '' : '='.repeat(4 - (padded.length % 4));
  const binary = atob(padded + padding);
  return new Uint8Array(binary.split('').map((c) => c.charCodeAt(0)));
}
