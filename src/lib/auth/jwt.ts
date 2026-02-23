/**
 * JWT implementation using Web Crypto API (Cloudflare Workers compatible).
 *
 * Uses HMAC-SHA256 for signing — zero npm dependencies.
 * Tokens include: sub (userId), email, tier, iat, exp.
 */

import { NextResponse } from 'next/server';

export interface JwtPayload {
  sub: number;       // user ID
  email: string;
  tier: string;      // subscription tier
  sessionId: number; // session row ID (for revocation)
  iat: number;       // issued at (unix seconds)
  exp: number;       // expires at (unix seconds)
}

const JWT_EXPIRY_SECONDS = 7 * 24 * 60 * 60; // 7 days
const COOKIE_NAME = 'tn_session';

/**
 * Create a signed JWT token.
 */
export async function createToken(payload: Omit<JwtPayload, 'iat' | 'exp'>, secret: string): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const fullPayload: JwtPayload = {
    ...payload,
    iat: now,
    exp: now + JWT_EXPIRY_SECONDS,
  };

  const header = { alg: 'HS256', typ: 'JWT' };
  const headerB64 = objectToBase64Url(header);
  const payloadB64 = objectToBase64Url(fullPayload);
  const signingInput = `${headerB64}.${payloadB64}`;

  const key = await getSigningKey(secret);
  const signature = await crypto.subtle.sign(
    'HMAC',
    key,
    new TextEncoder().encode(signingInput),
  );

  const signatureB64 = arrayBufferToBase64Url(signature);
  return `${signingInput}.${signatureB64}`;
}

/**
 * Verify and decode a JWT token.
 * Returns the payload if valid, null if expired/invalid.
 */
export async function verifyToken(token: string, secret: string): Promise<JwtPayload | null> {
  const parts = token.split('.');
  if (parts.length !== 3) return null;

  const [headerB64, payloadB64, signatureB64] = parts;
  const signingInput = `${headerB64}.${payloadB64}`;

  try {
    const key = await getSigningKey(secret);
    const signatureBytes = base64UrlToArrayBuffer(signatureB64);

    const valid = await crypto.subtle.verify(
      'HMAC',
      key,
      signatureBytes,
      new TextEncoder().encode(signingInput),
    );

    if (!valid) return null;

    const payload = JSON.parse(
      new TextDecoder().decode(base64UrlToArrayBuffer(payloadB64)),
    ) as JwtPayload;

    // Check expiry
    const now = Math.floor(Date.now() / 1000);
    if (payload.exp < now) return null;

    return payload;
  } catch {
    return null;
  }
}

/**
 * Set the auth JWT cookie on a response.
 */
export function setAuthCookie(response: NextResponse, token: string): NextResponse {
  response.cookies.set(COOKIE_NAME, token, {
    httpOnly: true,
    secure: true,
    sameSite: 'strict',
    path: '/',
    maxAge: JWT_EXPIRY_SECONDS,
  });
  return response;
}

/**
 * Clear the auth cookie on a response.
 */
export function clearAuthCookie(response: NextResponse): NextResponse {
  response.cookies.set(COOKIE_NAME, '', {
    httpOnly: true,
    secure: true,
    sameSite: 'strict',
    path: '/',
    maxAge: 0,
  });
  return response;
}

/**
 * Read the JWT token from a request's cookies.
 */
export function getTokenFromRequest(request: Request): string | null {
  const cookieHeader = request.headers.get('cookie');
  if (!cookieHeader) return null;

  const cookies = parseCookies(cookieHeader);
  return cookies[COOKIE_NAME] ?? null;
}

/** Get the session cookie name (for use in middleware) */
export function getSessionCookieName(): string {
  return COOKIE_NAME;
}

/** Get the JWT expiry in seconds */
export function getJwtExpirySeconds(): number {
  return JWT_EXPIRY_SECONDS;
}

// ── Internal helpers ──

async function getSigningKey(secret: string): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify'],
  );
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function objectToBase64Url(obj: any): string {
  const json = JSON.stringify(obj);
  const bytes = new TextEncoder().encode(json);
  return arrayBufferToBase64Url(bytes.buffer as ArrayBuffer);
}

function arrayBufferToBase64Url(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const binary = Array.from(bytes).map((b) => String.fromCharCode(b)).join('');
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToArrayBuffer(str: string): ArrayBuffer {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/');
  const padding = padded.length % 4 === 0 ? '' : '='.repeat(4 - (padded.length % 4));
  const binary = atob(padded + padding);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer as ArrayBuffer;
}

function parseCookies(cookieHeader: string): Record<string, string> {
  const cookies: Record<string, string> = {};
  for (const pair of cookieHeader.split(';')) {
    const [key, ...values] = pair.trim().split('=');
    if (key) {
      cookies[key.trim()] = values.join('=').trim();
    }
  }
  return cookies;
}
