import "server-only";

import { cookies } from "next/headers";
import { signSessionToken, verifySessionToken, type Session } from "./session-token";

const secure = process.env.NODE_ENV === "production";
const cookieName = secure ? "__Host-repo-progression-session" : "repo-progression-session";
const cookieOptions = { httpOnly: true, secure, sameSite: "lax", path: "/" } as const;

type AuthenticationResult =
  | { authenticated: false; session: null }
  | { authenticated: true; session: Session };

export async function authenticate(): Promise<AuthenticationResult> {
  const token = (await cookies()).get(cookieName)?.value;
  const session = token ? await verifySessionToken(token) : null;

  return session
    ? { authenticated: true, session }
    : { authenticated: false, session: null };
}

// Call from a Server Action or Route Handler after verifying the user's identity.
export async function createSession(userId: string): Promise<void> {
  const { token, expiresAt } = await signSessionToken(userId);
  (await cookies()).set(cookieName, token, { ...cookieOptions, expires: expiresAt });
}

export async function clearSession(): Promise<void> {
  (await cookies()).set(cookieName, "", { ...cookieOptions, maxAge: 0 });
}
