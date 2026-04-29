import { PrismaClient, Prisma } from '@prisma/client';

// Prevent multiple Prisma instances in development
const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

// Determine log level based on environment
const getLogLevel = (): Prisma.LogLevel[] => {
  // If PRISMA_LOG_LEVEL is set, use it (warn, error, info, query)
  const envLogLevel = process.env.PRISMA_LOG_LEVEL;
  if (envLogLevel === 'warn') {
    return ['warn'];
  }
  if (envLogLevel === 'none' || envLogLevel === '') {
    return []; // No logging
  }
  
  // Default: only warnings in development, nothing in production
  return process.env.NODE_ENV === 'development' ? ['warn'] : [];
};

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: getLogLevel(),
    errorFormat: 'minimal', // Use minimal error format to reduce verbosity
  });

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma;
}

export default prisma;
