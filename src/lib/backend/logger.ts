import pino from 'pino';

// Determine if we're in development mode
const isDevelopment = process.env.NODE_ENV === 'development';
const logLevel = process.env.LOG_LEVEL || (isDevelopment ? 'debug' : 'info');

// Create base logger configuration
const pinoConfig: pino.LoggerOptions = {
  level: logLevel,
  timestamp: pino.stdTimeFunctions.isoTime,
};

// Create the base logger
// Note: Don't use pino-pretty as a transport directly - instead, pipe to it externally
// This allows better control over stdout/stderr separation
const baseLogger = pino(pinoConfig);

/**
 * Get a child logger for a specific module
 * @param name - Module name (e.g., 'outline.sync', 'cli.outline2db')
 */
export function getLogger(name: string) {
  return baseLogger.child({ name });
}

export default baseLogger;
