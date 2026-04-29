// Cookie management utilities
import Cookies from 'js-cookie';

const SESSION_COOKIE_NAME = 'cognisync_session_id';

/**
 * Set session ID in a session cookie (expires when browser closes)
 */
export function setSessionCookie(sessionId: string): void {
  Cookies.set(SESSION_COOKIE_NAME, sessionId, {
    // Session cookie - expires when browser closes
    sameSite: 'strict',
    secure: process.env.NODE_ENV === 'production',
  });
}

/**
 * Get session ID from cookie
 */
export function getSessionCookie(): string | undefined {
  return Cookies.get(SESSION_COOKIE_NAME);
}

/**
 * Remove session cookie
 */
export function removeSessionCookie(): void {
  Cookies.remove(SESSION_COOKIE_NAME);
}

/**
 * Generate a new session ID
 */
export function generateSessionId(): string {
  return `session_${Date.now()}_${Math.random().toString(36).substring(2, 15)}`;
}
