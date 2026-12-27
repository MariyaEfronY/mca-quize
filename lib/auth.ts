import "server-only";

import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { Types } from "mongoose";

import connectDB from "@/lib/mongodb";
import EventAdmin from "@/models/EventAdmin";

// ==========================================
// CONFIGURATION
// ==========================================

const COOKIE_NAME = "bootfete_admin_session";

const SESSION_DURATION = 60 * 60 * 8; // 8 hours

const JWT_SECRET = process.env.JWT_SECRET;

if (!JWT_SECRET || JWT_SECRET.length < 32) {
  throw new Error("JWT_SECRET must contain at least 32 characters.");
}

const secretKey = new TextEncoder().encode(JWT_SECRET);

// ==========================================
// SESSION TYPES
// ==========================================

export interface AuthSession {
  adminId: string;
  name: string;
  email: string;
  role: "super_admin" | "event_admin";
  eventId: string | null;
}

// ==========================================
// CREATE ADMIN SESSION
// ==========================================

export async function createAdminSession(admin: {
  _id: Types.ObjectId;
  name: string;
  email: string;
  role: "super_admin" | "event_admin";
  eventId?: Types.ObjectId | null;
}): Promise<void> {
  const eventId = admin.eventId ? admin.eventId.toString() : null;

  const token = await new SignJWT({
    name: admin.name,
    email: admin.email,
    role: admin.role,
    eventId,
  })
    .setProtectedHeader({
      alg: "HS256",
    })
    .setSubject(admin._id.toString())
    .setIssuedAt()
    .setExpirationTime(`${SESSION_DURATION}s`)
    .sign(secretKey);

  const cookieStore = await cookies();

  cookieStore.set(COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_DURATION,
  });
}

// ==========================================
// GET AUTHENTICATED ADMIN
// ==========================================

export async function getAuthSession(): Promise<AuthSession | null> {
  try {
    const cookieStore = await cookies();

    const token = cookieStore.get(COOKIE_NAME)?.value;

    if (!token) {
      return null;
    }

    const { payload } = await jwtVerify(token, secretKey, {
      algorithms: ["HS256"],
    });

    if (
      !payload.sub ||
      typeof payload.role !== "string" ||
      !["super_admin", "event_admin"].includes(payload.role)
    ) {
      return null;
    }

    await connectDB();

    // Verify that the admin still exists and is active.
    const admin = await EventAdmin.findById(payload.sub)
      .select("_id name email role eventId isActive")
      .lean();

    if (!admin || !admin.isActive) {
      return null;
    }

    return {
      adminId: admin._id.toString(),
      name: admin.name,
      email: admin.email,
      role: admin.role,
      eventId: admin.eventId ? admin.eventId.toString() : null,
    };
  } catch {
    return null;
  }
}

// ==========================================
// REQUIRE AUTHENTICATED ADMIN
// ==========================================

export async function requireAdmin(): Promise<AuthSession> {
  const session = await getAuthSession();

  if (!session) {
    throw new Error("UNAUTHORIZED");
  }

  return session;
}

// ==========================================
// REQUIRE SUPER ADMIN
// ==========================================

export async function requireSuperAdmin(): Promise<AuthSession> {
  const session = await requireAdmin();

  if (session.role !== "super_admin") {
    throw new Error("FORBIDDEN");
  }

  return session;
}

// ==========================================
// VERIFY EVENT ACCESS
// ==========================================

export async function requireEventAccess(
  eventId: string,
): Promise<AuthSession> {
  const session = await requireAdmin();

  if (!Types.ObjectId.isValid(eventId)) {
    throw new Error("INVALID_EVENT_ID");
  }

  // Super admin can access all events.
  if (session.role === "super_admin") {
    return session;
  }

  // Event admin can access only their assigned event.
  if (session.eventId !== eventId) {
    throw new Error("FORBIDDEN");
  }

  return session;
}

// ==========================================
// DESTROY ADMIN SESSION
// ==========================================

export async function destroyAdminSession(): Promise<void> {
  const cookieStore = await cookies();

  cookieStore.delete(COOKIE_NAME);
}
