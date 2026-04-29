import jwt from 'jsonwebtoken';

export interface BotTokenPayload {
  iss: string;
  sub: string;
  ukid: number;
  email: string;
  phone: string;
  userType: string;
  verificationStatus: string;
  name: string;
  adminRoles: string[];
  jti: string;
  iat: number;
  exp: number;
}

export interface TokenValidationResult {
  valid: boolean;
  error?: string;
  payload?: BotTokenPayload;
}

/**
 * Validates a JWT token for bot access
 * Checks signature, expiration, and format
 */
export function validateBotToken(token: string): TokenValidationResult {
  const secret = process.env.JWT_SECRET;

  if (!secret) {
    return {
      valid: false,
      error: 'Server configuration error: JWT secret not set',
    };
  }

  if (!token || typeof token !== 'string') {
    return {
      valid: false,
      error: 'No valid token provided',
    };
  }

  try {
    const payload = jwt.verify(token, secret) as BotTokenPayload;

    // Additional validation
    if (!payload.exp) {
      return {
        valid: false,
        error: 'Token missing expiration',
      };
    }

    // Check if token is expired
    const now = Math.floor(Date.now() / 1000);
    if (payload.exp < now) {
      const expireDate = new Date(payload.exp * 1000).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
      return {
        valid: false,
        error: `Token expired (valid until: ${expireDate})`,
      };
    }

    return {
      valid: true,
      payload,
    };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';

    if (errorMessage.includes('invalid signature')) {
      return {
        valid: false,
        error: 'Invalid token signature',
      };
    }

    if (errorMessage.includes('jwt malformed')) {
      return {
        valid: false,
        error: 'Malformed token',
      };
    }

    if (errorMessage.includes('jwt expired')) {
      return {
        valid: false,
        error: 'Token expired',
      };
    }

    return {
      valid: false,
      error: `Invalid token: ${errorMessage}`,
    };
  }
}

/**
 * Generates a JWT token for bot access
 */
export function generateBotToken(
  payload: Omit<BotTokenPayload, 'iat' | 'exp'>,
  expiresInSeconds: number = 86400 // 24 hours default
): string {
  const secret = process.env.JWT_SECRET;

  if (!secret) {
    throw new Error('Server configuration error: JWT secret not set');
  }

  return jwt.sign(payload, secret, {
    expiresIn: expiresInSeconds,
    algorithm: 'HS256',
  });
}
