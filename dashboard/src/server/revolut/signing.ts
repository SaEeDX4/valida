/**
 * Revolut Business API request signing (agent-revolut-api.md §3.2, verified
 * against Revolut's published demo vectors — see signing.test.ts):
 *   message   = timestamp_ms + METHOD + path + query + minified_json_body
 *   signature = Base64( Ed25519_sign(private_key, message) )
 */

import { sign } from "crypto";

export function buildSignatureMessage(timestampMs: string, method: string, path: string, query = "", body = ""): string {
  return `${timestampMs}${method.toUpperCase()}${path}${query}${body}`;
}

export function signRequest(privateKeyPem: string, timestampMs: string, method: string, path: string, query = "", body = ""): string {
  const message = buildSignatureMessage(timestampMs, method, path, query, body);
  return sign(null, Buffer.from(message), privateKeyPem).toString("base64");
}
