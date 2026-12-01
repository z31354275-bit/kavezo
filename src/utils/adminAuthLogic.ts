export interface PasswordStrengthResult {
  valid: boolean;
  error?: string;
  score: number;
  checks: {
    minLength: boolean;
    hasLetter: boolean;
    hasNumberOrSymbol: boolean;
  };
}

export function validatePasswordStrength(password: string): PasswordStrengthResult {
  const minLength = password.length >= 8;
  const hasLetter = /[a-zA-Z]/.test(password);
  const hasNumberOrSymbol = /[0-9!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]/.test(password);

  const score = [minLength, hasLetter, hasNumberOrSymbol, password.length >= 12].filter(Boolean).length;

  if (!minLength) {
    return {
      valid: false,
      error: 'Password must be at least 8 characters long.',
      score,
      checks: { minLength, hasLetter, hasNumberOrSymbol },
    };
  }
  if (!hasLetter || !hasNumberOrSymbol) {
    return {
      valid: false,
      error: 'Include both letters and at least one number or symbol.',
      score,
      checks: { minLength, hasLetter, hasNumberOrSymbol },
    };
  }

  return {
    valid: true,
    score,
    checks: { minLength, hasLetter, hasNumberOrSymbol },
  };
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

export interface RateLimitEntry {
  failures: number;
  windowStart: number;
  lockedUntil: number | null;
}

export interface RateLimitStatus {
  allowed: boolean;
  remainingAttempts: number;
  retryAfterSeconds: number;
  lockedUntil: number | null;
}

export class AuthRateLimiter {
  private readonly maxAttempts: number;
  private readonly windowMs: number;
  private readonly lockoutMs: number;
  private readonly entries: Map<string, RateLimitEntry>;

  constructor(options?: { maxAttempts?: number; windowMs?: number; lockoutMs?: number }) {
    this.maxAttempts = options?.maxAttempts ?? 5;
    this.windowMs = options?.windowMs ?? 15 * 60 * 1000;
    this.lockoutMs = options?.lockoutMs ?? 60 * 1000;
    this.entries = new Map();
  }

  check(key: string, now = Date.now()): RateLimitStatus {
    const entry = this.entries.get(key);
    if (!entry) {
      return {
        allowed: true,
        remainingAttempts: this.maxAttempts,
        retryAfterSeconds: 0,
        lockedUntil: null,
      };
    }

    if (entry.lockedUntil !== null) {
      if (now < entry.lockedUntil) {
        return {
          allowed: false,
          remainingAttempts: 0,
          retryAfterSeconds: Math.max(1, Math.ceil((entry.lockedUntil - now) / 1000)),
          lockedUntil: entry.lockedUntil,
        };
      }
      // Lockout window elapsed cleanly -> reset
      this.entries.delete(key);
      return {
        allowed: true,
        remainingAttempts: this.maxAttempts,
        retryAfterSeconds: 0,
        lockedUntil: null,
      };
    }

    if (now - entry.windowStart > this.windowMs) {
      this.entries.delete(key);
      return {
        allowed: true,
        remainingAttempts: this.maxAttempts,
        retryAfterSeconds: 0,
        lockedUntil: null,
      };
    }

    return {
      allowed: true,
      remainingAttempts: Math.max(0, this.maxAttempts - entry.failures),
      retryAfterSeconds: 0,
      lockedUntil: null,
    };
  }

  recordFailure(key: string, now = Date.now()): RateLimitStatus {
    const current = this.check(key, now);
    if (!current.allowed) {
      return current;
    }

    const existing = this.entries.get(key);
    const failures = existing ? existing.failures + 1 : 1;
    const windowStart = existing ? existing.windowStart : now;
    const lockedUntil = failures >= this.maxAttempts ? now + this.lockoutMs : null;

    this.entries.set(key, {
      failures,
      windowStart,
      lockedUntil,
    });

    if (lockedUntil !== null) {
      return {
        allowed: false,
        remainingAttempts: 0,
        retryAfterSeconds: Math.max(1, Math.ceil(this.lockoutMs / 1000)),
        lockedUntil,
      };
    }

    return {
      allowed: true,
      remainingAttempts: Math.max(0, this.maxAttempts - failures),
      retryAfterSeconds: 0,
      lockedUntil: null,
    };
  }

  reset(key: string): void {
    this.entries.delete(key);
  }
}
