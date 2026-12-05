import jwt from "jsonwebtoken";
import { cookies, headers } from "next/headers";
import { requireSecret } from "@/lib/secrets";

const COOKIE_NAME = "ifind_token";

export interface AuthSession {
  userId: string;
  email: string;
  username: string;
  role: "student";
  /** Session version the token was issued at; must equal User.tokenVersion. */
  tv?: number;
}

function getJwtSecret(): string {
  return requireSecret("JWT_SECRET");
}

export function signToken(session: AuthSession, tokenVersion = 0): string {
  // A session decoded from an existing token carries iat/exp, which jwt.sign refuses together with expiresIn
  const claims: AuthSession & { iat?: number; exp?: number } = { ...session, tv: tokenVersion };
  delete claims.iat;
  delete claims.exp;
  return jwt.sign(claims, getJwtSecret(), { expiresIn: "30d" });
}

export function verifyToken(token: string): AuthSession | null {
  try {
    return jwt.verify(token, getJwtSecret()) as AuthSession;
  } catch {
    return null;
  }
}

export async function getSession(req?: Request): Promise<AuthSession | null> {
  let token: string | undefined;

  // 1. Try reading Authorization header (Mobile APK Bearer token)
  if (req) {
    const auth = req.headers.get("authorization") || req.headers.get("x-auth-token");
    if (auth) {
      const m = auth.match(/^bearer\s+(.+)$/i);
      token = m ? m[1].trim() : auth.trim();
    }
  }

  if (!token) {
    try {
      const h = await headers();
      const auth = h.get("authorization") || h.get("x-auth-token");
      if (auth) {
        const m = auth.match(/^bearer\s+(.+)$/i);
        token = m ? m[1].trim() : auth.trim();
      }
    } catch {
      // outside request context
    }
  }

  // 2. Fall back to Cookie (Standard Web Browsers)
  if (!token) {
    const cookieStore = await cookies();
    token = cookieStore.get(COOKIE_NAME)?.value;
  }

  const session = token ? verifyToken(token) : null;
  if (!session) return null;
  // A token stays cryptographically valid for 30 days, so ban and revocation are checked against the database
  // on every request (cached for seconds). A missing account, a ban, or an outdated session version ends the session.
  const { getAccountState } = await import("@/lib/banCheck");
  const state = await getAccountState(session.userId);
  if (!state) return session; // lookup failed; routes that need the database will fail on their own
  if (!state.exists || state.banned || (session.tv ?? 0) !== state.tokenVersion) return null;
  return session;
}

export function authCookie(token: string) {
  return {
    name: COOKIE_NAME,
    value: token,
    options: {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: (process.env.NODE_ENV === "production" ? "none" : "lax") as "none" | "lax",
      maxAge: 60 * 60 * 24 * 30, // 30 days (1 month)
      path: "/",
    },
  };
}

export { COOKIE_NAME };
