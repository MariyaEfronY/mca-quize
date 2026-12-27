import "server-only";

import { SignJWT, jwtVerify } from "jose";

const PROJECTOR_TOKEN_EXPIRY = "12h";

function getProjectorSecret() {
  const secret = process.env.PROJECTOR_JWT_SECRET;

  if (!secret || secret.length < 32) {
    throw new Error("PROJECTOR_JWT_SECRET must contain at least 32 characters");
  }

  return new TextEncoder().encode(secret);
}

export async function createProjectorToken(
  eventId: string,
  roundNumber: number,
) {
  if (![1, 2, 3].includes(roundNumber)) {
    throw new Error("Invalid round number");
  }

  return new SignJWT({
    purpose: "projector",
    eventId,
    roundNumber,
  })
    .setProtectedHeader({
      alg: "HS256",
    })
    .setIssuedAt()
    .setExpirationTime(PROJECTOR_TOKEN_EXPIRY)
    .sign(getProjectorSecret());
}

export async function verifyProjectorToken(token: string) {
  try {
    const { payload } = await jwtVerify(token, getProjectorSecret(), {
      algorithms: ["HS256"],
    });

    if (
      payload.purpose !== "projector" ||
      typeof payload.eventId !== "string" ||
      ![1, 2, 3].includes(Number(payload.roundNumber))
    ) {
      return null;
    }

    return {
      eventId: payload.eventId,
      roundNumber: Number(payload.roundNumber),
    };
  } catch {
    return null;
  }
}
