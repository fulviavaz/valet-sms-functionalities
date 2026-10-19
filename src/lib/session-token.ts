import { jwtVerify, SignJWT } from "jose";

export const SESSION_COOKIE = "valet_session";
export const SESSION_MAX_AGE = 60 * 60 * 8; // 8 horas

export type SessionPayload = {
  userId: string;
  role: string;
  name: string;
  establishmentId: string | null;
  impersonatorId?: string | null;
};

function secret() {
  return new TextEncoder().encode(
    process.env.AUTH_SECRET ??
      process.env.JWT_ACCESS_SECRET ??
      "dev-secret-change-me"
  );
}

export async function signSessionToken(
  payload: SessionPayload
): Promise<string> {
  return new SignJWT(payload)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_MAX_AGE}s`)
    .sign(secret());
}

export async function verifySessionToken(
  token: string
): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, secret());
    return payload as unknown as SessionPayload;
  } catch {
    return null;
  }
}
