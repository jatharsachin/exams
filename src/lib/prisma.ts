// src/lib/prisma.ts
// Robust Prisma Client wrapper with fallback for local builds

let prismaClient: any;

try {
  const { PrismaClient } = require("@prisma/client");
  const globalForPrisma = global as unknown as { prisma: any };
  prismaClient =
    globalForPrisma.prisma ||
    new PrismaClient({
      log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
    });
  if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prismaClient;
} catch (err) {
  // Graceful fallback for mock mode
  prismaClient = {};
}

export const prisma = prismaClient;
export default prisma;
