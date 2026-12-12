import "server-only";
import { Prisma, type Role } from "@prisma/client";
import { prisma } from "@/server/db";

export const DEFAULT_SUPER_ADMIN_EMAIL = "humansaees0@gmail.com";
export const SUPER_ADMIN_ROLES: Role[] = ["CUSTOMER", "SUPER_ADMIN"];

export function designatedSuperAdminEmails(): string[] {
  const configured = [
    DEFAULT_SUPER_ADMIN_EMAIL,
    ...(process.env.SUPER_ADMIN_EMAIL ?? "").split(","),
    ...(process.env.ADMIN_EMAIL ?? "").split(","),
  ]
    .map((value) => value.trim().toLowerCase())
    .filter(Boolean);
  return [...new Set(configured)];
}

export function isDesignatedSuperAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  return designatedSuperAdminEmails().includes(email.trim().toLowerCase());
}

export async function ensureDesignatedSuperAdminRoles(user: {
  id: string;
  email: string;
  roles: Role[];
}): Promise<Role[]> {
  if (!isDesignatedSuperAdminEmail(user.email)) return user.roles;
  if (user.roles.includes("SUPER_ADMIN")) return user.roles;
  const updated = await prisma.user.update({
    where: { id: user.id },
    data: { roles: SUPER_ADMIN_ROLES, emailVerified: true },
    select: { roles: true },
  });
  return updated.roles;
}

export async function ensureDesignatedSuperAdminUser(email: string) {
  const normalized = email.trim().toLowerCase();
  if (!isDesignatedSuperAdminEmail(normalized)) return null;

  const existing = await prisma.user.findUnique({
    where: { email: normalized },
    include: { accounts: { where: { providerId: "credential" } } },
  });

  if (existing) {
    if (!existing.roles.includes("SUPER_ADMIN") || !existing.emailVerified) {
      return prisma.user.update({
        where: { id: existing.id },
        data: { roles: SUPER_ADMIN_ROLES, emailVerified: true },
        include: { accounts: { where: { providerId: "credential" } } },
      });
    }
    return existing;
  }

  try {
    return await prisma.user.create({
      data: {
        email: normalized,
        name: "Super Admin",
        emailVerified: true,
        roles: SUPER_ADMIN_ROLES,
      },
      include: { accounts: { where: { providerId: "credential" } } },
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return prisma.user.update({
        where: { email: normalized },
        data: { roles: SUPER_ADMIN_ROLES, emailVerified: true },
        include: { accounts: { where: { providerId: "credential" } } },
      });
    }
    throw error;
  }
}
