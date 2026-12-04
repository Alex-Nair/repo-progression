import "server-only";

import { Buffer } from "node:buffer";
import { errors, jwtVerify, SignJWT } from "jose";

const algorithm = "HS256";
const issuer = "repo-progression";
const audience = "repo-progression-web";
const tokenType = "repo-progression-session+jwt";
const lifetimeSeconds = 24 * 60 * 60;

export type Session = {
  userId: string;
  expiresAt: Date;
};

function signingKey() {
  const secret = process.env.SESSION_SECRET ?? "";
  const key = Buffer.from(secret, "base64url");

  if (!/^[A-Za-z0-9_-]+$/.test(secret) || secret.length % 4 === 1 || key.length < 32) {
    throw new Error("SESSION_SECRET must contain at least 32 random bytes encoded as base64url.");
  }

  return key;
}

export async function signSessionToken(userId: string) {
  if (!userId.trim()) {
    throw new Error("A user ID is required to create a session.");
  }

  const issuedAt = Math.floor(Date.now() / 1000);
  const expiresAt = issuedAt + lifetimeSeconds;
  const token = await new SignJWT({})
    .setProtectedHeader({ alg: algorithm, typ: tokenType })
    .setIssuer(issuer)
    .setAudience(audience)
    .setSubject(userId)
    .setIssuedAt(issuedAt)
    .setExpirationTime(expiresAt)
    .sign(signingKey());

  return { token, expiresAt: new Date(expiresAt * 1000) };
}

export async function verifySessionToken(token: string): Promise<Session | null> {
  const key = signingKey();

  try {
    const { payload } = await jwtVerify(token, key, {
      algorithms: [algorithm],
      issuer,
      audience,
      typ: tokenType,
      requiredClaims: ["sub", "iat", "exp"],
      maxTokenAge: lifetimeSeconds,
    });

    if (typeof payload.sub !== "string" || !payload.sub.trim()) {
      return null;
    }

    if (
      typeof payload.iat !== "number" ||
      typeof payload.exp !== "number" ||
      payload.exp <= payload.iat ||
      payload.exp - payload.iat > lifetimeSeconds
    ) {
      return null;
    }

    return { userId: payload.sub, expiresAt: new Date(payload.exp * 1000) };
  } catch (error) {
    if (error instanceof errors.JOSEError) return null;
    throw error;
  }
}
