/**
 * Web API response formatting
 * Ensures consistent CommandResponse format for web/server actions
 */

import { CommandResponse } from '../types';

/**
 * Ensure response is properly formatted for web API
 * This is mostly a pass-through, but can be extended for validation/normalization
 */
export function formatWebResponse<T = unknown>(response: CommandResponse<T>): CommandResponse<T> {
  return {
    success: response.success,
    command: response.command,
    data: response.data,
    summary: response.summary,
    error: response.error,
    timestamp: response.timestamp,
  };
}
