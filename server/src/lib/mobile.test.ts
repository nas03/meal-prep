import { describe, it, expect, vi } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { loopbackOrToken, lanIpAddresses, loadOrCreateToken } from './mobile';

interface MockReqOpts {
  ip?: string;
  path?: string;
  header?: Record<string, string>;
  query?: Record<string, unknown>;
}
function mockReq(opts: MockReqOpts = {}) {
  return {
    path: opts.path ?? '/pantry',
    ip: opts.ip,
    socket: { remoteAddress: opts.ip },
    header: (h: string) => opts.header?.[h.toLowerCase()],
    query: opts.query ?? {},
  } as any;
}
function mockRes() {
  const status = vi.fn().mockReturnThis();
  const json = vi.fn().mockReturnThis();
  return { status, json } as any;
}

describe('loopbackOrToken', () => {
  const mw = loopbackOrToken(() => 'sekret');

  it('allows loopback without a token', () => {
    const next = vi.fn();
    mw(mockReq({ ip: '127.0.0.1' }), mockRes(), next);
    expect(next).toHaveBeenCalled();
  });

  it('rejects non-loopback without a token (401)', () => {
    const next = vi.fn();
    const res = mockRes();
    mw(mockReq({ ip: '192.168.1.5' }), res, next);
    expect(next).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(401);
  });

  it('allows non-loopback with a matching x-mealprep-token header', () => {
    const next = vi.fn();
    mw(mockReq({ ip: '192.168.1.5', header: { 'x-mealprep-token': 'sekret' } }), mockRes(), next);
    expect(next).toHaveBeenCalled();
  });

  it('allows non-loopback with a matching ?token query', () => {
    const next = vi.fn();
    mw(mockReq({ ip: '192.168.1.5', query: { token: 'sekret' } }), mockRes(), next);
    expect(next).toHaveBeenCalled();
  });

  it('rejects non-loopback with the wrong token', () => {
    const next = vi.fn();
    const res = mockRes();
    mw(mockReq({ ip: '192.168.1.5', header: { 'x-mealprep-token': 'wrong' } }), res, next);
    expect(res.status).toHaveBeenCalledWith(401);
  });

  it('skips the /_lan path so that route can gate itself', () => {
    const next = vi.fn();
    mw(mockReq({ ip: '192.168.1.5', path: '/_lan' }), mockRes(), next);
    expect(next).toHaveBeenCalled();
  });
});

describe('lanIpAddresses', () => {
  it('returns only non-internal IPv4 addresses', () => {
    const fake = () => ({
      en0: [
        { address: '192.168.1.20', family: 'IPv4', internal: false },
        { address: 'fe80::1', family: 'IPv6', internal: false },
      ],
      lo0: [{ address: '127.0.0.1', family: 'IPv4', internal: true }],
    } as any);
    expect(lanIpAddresses(fake)).toEqual(['192.168.1.20']);
  });
});

describe('loadOrCreateToken', () => {
  it('creates a token on first call and reuses it after', () => {
    const file = path.join(os.tmpdir(), `mptoken-${Math.random().toString(36).slice(2)}.txt`);
    try {
      const a = loadOrCreateToken(file);
      const b = loadOrCreateToken(file);
      expect(a).toMatch(/^[0-9a-f]+$/);
      expect(a).toBe(b);
    } finally {
      try { fs.unlinkSync(file); } catch { /* ignore */ }
    }
  });
});
