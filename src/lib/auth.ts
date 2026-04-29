// JWT utilities for server-side use
import jwt from 'jsonwebtoken';
import { getLogger } from './backend/logger';

const logger = getLogger('auth');
const JWT_SECRET = process.env.JWT_SECRET || 'cognisync-secret-key-2025';

export interface JWTPayload {
  userId: string;
  email?: string;
  name?: string;
  iat?: number;
  exp?: number;
}

/**
 * Verify and decode JWT token (server-side only)
 */
export function verifyToken(token: string): JWTPayload | null {
  try {
    const decoded = jwt.verify(token, JWT_SECRET) as JWTPayload;
    return decoded;
  } catch (error) {
    logger.debug({ error: error instanceof Error ? error.message : String(error) }, 'jwt_verification_failed');
    return null;
  }
}
