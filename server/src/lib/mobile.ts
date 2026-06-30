/**
 * Opt-in mobile/LAN access helpers.
 *
 * The server is localhost-only by default. With `MEAL_PREP_LAN=1` it binds
 * `0.0.0.0` and gates every non-loopback request behind a random access token
 * (so the open API isn't wide open on the Wi-Fi). The desktop UI reads
 * `GET /api/_lan` (loopback-only) to render a QR code with the token for the
 * phone.
 */
import { RequestHandler } from 'express';
import os from 'os';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

export const DEFAULT_TOKEN_PATH = path.resolve(process.cwd(), '.lan-token');

/** Read the access token, creating (and persisting) one on first use. */
export function loadOrCreateToken(filePath = DEFAULT_TOKEN_PATH): string {
  try {
    const existing = fs.readFileSync(filePath, 'utf8').trim();
    if (existing) return existing;
  } catch {
    /* not yet created */
  }
  const token = crypto.randomBytes(12).toString('hex');
  try {
    fs.writeFileSync(filePath, token, { mode: 0o600 });
  } catch {
    /* read-only FS (e.g. packed app) — the in-memory token still works */
  }
  return token;
}

/** Is this request coming from the local machine? */
export function isLoopback(req: { ip?: string; socket?: { remoteAddress?: string | null } }): boolean {
  const raw = req.ip ?? req.socket?.remoteAddress ?? '';
  const ip = raw.replace(/^::ffff:/, '');
  return ip === '127.0.0.1' || ip === '::1' || ip === '';
}

/**
 * Middleware: allow loopback unconditionally; otherwise require a token in the
 * `x-mealprep-token` header or `?token=` query. Always lets `/_lan` through so
 * that route can gate itself (it returns the token to the desktop only).
 */
export function loopbackOrToken(getToken: () => string | null): RequestHandler {
  return (req, res, next) => {
    if (req.path === '/_lan') return next();
    if (isLoopback(req)) return next();
    const token = getToken();
    const provided =
      (req.header('x-mealprep-token') as string | undefined) ||
      (typeof req.query.token === 'string' ? req.query.token : '');
    if (token && provided === token) return next();
    res.status(401).json({ error: 'Unauthorized: missing or invalid access token' });
  };
}

export interface LanInfo {
  lan: boolean;
  ips: string[];
  port: number;
  token: string | null;
}

/** Handler for `GET /api/_lan` — loopback-only (never leaks the token remotely). */
export function lanHandler(opts: { lan: boolean; port: number; getToken: () => string | null; getInterfaces?: () => NodeJS.Dict<os.NetworkInterfaceInfo[]> }): RequestHandler {
  return (req, res) => {
    if (!isLoopback(req)) {
      res.status(403).json({ error: 'forbidden' });
      return;
    }
    const info: LanInfo = {
      lan: opts.lan,
      ips: lanIpAddresses(opts.getInterfaces),
      port: opts.port,
      token: opts.getToken(),
    };
    res.json(info);
  };
}

/** Non-internal IPv4 addresses on this machine (for the QR URL). */
export function lanIpAddresses(
  getInterfaces: () => NodeJS.Dict<os.NetworkInterfaceInfo[]> = () => os.networkInterfaces()
): string[] {
  const out: string[] = [];
  for (const addrs of Object.values(getInterfaces())) {
    for (const a of addrs ?? []) {
      if (a.family === 'IPv4' && !a.internal) out.push(a.address);
    }
  }
  return out;
}
