/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Gets the fully qualified URL for API requests, supporting both relative
 * routes (unified deployment) and absolute routes (split-tier deployment).
 */
export function getApiUrl(path: string): string {
  const metaEnv = (import.meta as any).env || {};
  const baseUrl = (metaEnv.VITE_API_URL as string) || '';
  // Strip trailing slash if present
  const normalizedBase = baseUrl.endsWith('/') ? baseUrl.slice(0, -1) : baseUrl;
  // Ensure path starts with slash
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return `${normalizedBase}${normalizedPath}`;
}
