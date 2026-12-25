import { createHash, randomBytes, randomUUID } from "node:crypto";
import { compare, hash, hashSync } from "bcryptjs";
import { z } from "zod";
import { AuthDatabase, type PublicUser } from "./database";
import {
  DisabledPasswordRecoveryDelivery,
  type PasswordRecoveryDelivery,
} from "./recovery-delivery";

const GENERIC_LOGIN_FAILURE = "Invalid email or password.";
const GENERIC_SIGNUP_FAILURE = "Unable to create account.";

const emailSchema = z
  .string()
  .trim()
  .max(254)
  .email()
  .transform((email) => email.toLowerCase());

const passwordSchema = z
  .string()
  .min(12)
  .max(128)
  .refine((password) => Buffer.byteLength(password, "utf8") <= 72);

interface AttemptBucket {
  failures: number;
  windowStartedAt: number;
}

export class AuthError extends Error {
  constructor(
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "AuthError";
  }
}

export interface AuthServiceOptions {
  now?: () => number;
  bcryptCost?: number;
  sessionTtlSeconds?: number;
  loginWindowSeconds?: number;
  maxLoginAttempts?: number;
  passwordResetTtlSeconds?: number;
  passwordResetWindowSeconds?: number;
  maxPasswordResetRequests?: number;
  recoveryDelivery?: PasswordRecoveryDelivery;
}

export class AuthService {
  private readonly now: () => number;
  private readonly bcryptCost: number;
  private readonly sessionTtlSeconds: number;
  private readonly loginWindowMilliseconds: number;
  private readonly maxLoginAttempts: number;
  private readonly passwordResetTtlSeconds: number;
  private readonly passwordResetWindowMilliseconds: number;
  private readonly maxPasswordResetRequests: number;
  private readonly recoveryDelivery: PasswordRecoveryDelivery;
  private readonly attempts = new Map<string, AttemptBucket>();
  private readonly passwordResetAttempts = new Map<string, AttemptBucket>();
  private readonly dummyPasswordHash: string;

  constructor(
    private readonly database: AuthDatabase,
    options: AuthServiceOptions = {},
  ) {
    this.now = options.now ?? Date.now;
    this.bcryptCost = options.bcryptCost ?? 12;
    this.sessionTtlSeconds = options.sessionTtlSeconds ?? 60 * 60 * 24 * 30;
    this.loginWindowMilliseconds =
      (options.loginWindowSeconds ?? 15 * 60) * 1000;
    this.maxLoginAttempts = options.maxLoginAttempts ?? 5;
    this.passwordResetTtlSeconds = options.passwordResetTtlSeconds ?? 15 * 60;
    this.passwordResetWindowMilliseconds =
      (options.passwordResetWindowSeconds ?? 60 * 60) * 1000;
    this.maxPasswordResetRequests = options.maxPasswordResetRequests ?? 3;
    this.recoveryDelivery =
      options.recoveryDelivery ?? new DisabledPasswordRecoveryDelivery();
    this.dummyPasswordHash = hashSync(
      "nonexistent-account-timing-padding",
      this.bcryptCost,
    );
  }

  async signup(input: {
    email: string;
    password: string;
  }): Promise<PublicUser> {
    const parsed = z
      .object({ email: emailSchema, password: passwordSchema })
      .safeParse(input);
    if (!parsed.success) {
      throw new AuthError(
        "INVALID_INPUT",
        "Enter a valid email and a password of 12–72 UTF-8 bytes.",
      );
    }

    const passwordHash = await hash(parsed.data.password, this.bcryptCost);
    const nowSeconds = this.nowSeconds();

    try {
      return this.database.insertUser({
        id: randomUUID(),
        email: parsed.data.email,
        passwordHash,
        nowSeconds,
      });
    } catch {
      throw new AuthError("ACCOUNT_CREATION_FAILED", GENERIC_SIGNUP_FAILURE);
    }
  }

  async login(input: {
    email: string;
    password: string;
    rateLimitKey?: string;
  }): Promise<{ user: PublicUser; sessionToken: string }> {
    const parsed = z
      .object({
        email: emailSchema,
        password: z.string().min(1).max(128),
        rateLimitKey: z.string().max(256).optional(),
      })
      .safeParse(input);

    if (!parsed.success) {
      throw new AuthError("INVALID_CREDENTIALS", GENERIC_LOGIN_FAILURE);
    }

    const bucketKey = `${parsed.data.rateLimitKey ?? "unknown-client"}:${parsed.data.email}`;
    this.assertWithinLoginLimit(bucketKey);

    const stored = this.database.findUserForAuthentication(parsed.data.email);
    const passwordMatches = await compare(
      parsed.data.password,
      stored?.passwordHash ?? this.dummyPasswordHash,
    );

    if (!stored || !passwordMatches) {
      this.recordLoginFailure(bucketKey);
      throw new AuthError("INVALID_CREDENTIALS", GENERIC_LOGIN_FAILURE);
    }

    this.attempts.delete(bucketKey);
    const sessionToken = randomBytes(32).toString("base64url");
    const nowSeconds = this.nowSeconds();
    this.database.createSession({
      tokenHash: hashSessionToken(sessionToken),
      userId: stored.id,
      nowSeconds,
      expiresAtSeconds: nowSeconds + this.sessionTtlSeconds,
    });

    return {
      user: {
        id: stored.id,
        email: stored.email,
        createdAt: stored.createdAt,
        updatedAt: stored.updatedAt,
      },
      sessionToken,
    };
  }

  async currentUser(
    sessionToken: string | null | undefined,
  ): Promise<PublicUser | null> {
    if (!sessionToken || sessionToken.length > 512) return null;
    const nowSeconds = this.nowSeconds();
    this.database.deleteExpiredSessions(nowSeconds);
    return this.database.findUserBySession(
      hashSessionToken(sessionToken),
      nowSeconds,
    );
  }

  async requestPasswordReset(input: {
    email: string;
    rateLimitKey?: string;
  }): Promise<{ accepted: true }> {
    const parsed = z
      .object({
        email: emailSchema,
        rateLimitKey: z.string().max(256).optional(),
      })
      .safeParse(input);
    if (!parsed.success) return { accepted: true };

    const bucketKey = `${parsed.data.rateLimitKey ?? "unknown-client"}:${parsed.data.email}`;
    if (!this.recordPasswordResetRequest(bucketKey)) return { accepted: true };

    const user = this.database.findUserForAuthentication(parsed.data.email);
    if (!user) return { accepted: true };

    const token = randomBytes(32).toString("base64url");
    const nowSeconds = this.nowSeconds();
    const expiresAtSeconds = nowSeconds + this.passwordResetTtlSeconds;
    const tokenHash = hashPasswordResetToken(token);
    this.database.replacePasswordResetToken({
      tokenHash,
      userId: user.id,
      nowSeconds,
      expiresAtSeconds,
    });
    try {
      await this.recoveryDelivery.sendPasswordRecovery({
        email: user.email,
        token,
        expiresAtSeconds,
      });
    } catch {
      this.database.deletePasswordResetToken(tokenHash);
    }
    return { accepted: true };
  }

  async resetPassword(input: {
    token: string;
    newPassword: string;
  }): Promise<{ success: true }> {
    const parsed = z
      .object({
        token: z.string().min(40).max(512),
        newPassword: passwordSchema,
      })
      .safeParse(input);
    if (!parsed.success) {
      throw new AuthError(
        "INVALID_RESET_TOKEN",
        "This password reset link is invalid or expired.",
      );
    }

    const passwordHash = await hash(parsed.data.newPassword, this.bcryptCost);
    const consumed = this.database.consumePasswordResetToken({
      tokenHash: hashPasswordResetToken(parsed.data.token),
      passwordHash,
      nowSeconds: this.nowSeconds(),
    });
    if (!consumed) {
      throw new AuthError(
        "INVALID_RESET_TOKEN",
        "This password reset link is invalid or expired.",
      );
    }
    return { success: true };
  }

  async deleteAccount(input: {
    sessionToken: string | null | undefined;
    password: string;
  }): Promise<{ success: true }> {
    const parsed = z
      .object({
        sessionToken: z.string().min(1).max(512),
        password: z.string().min(1).max(128),
      })
      .safeParse(input);
    if (!parsed.success) {
      throw new AuthError(
        "REAUTHENTICATION_FAILED",
        "Re-authentication failed.",
      );
    }

    const current = await this.currentUser(parsed.data.sessionToken);
    const stored = current
      ? this.database.findUserForAuthentication(current.email)
      : null;
    const passwordMatches = await compare(
      parsed.data.password,
      stored?.passwordHash ?? this.dummyPasswordHash,
    );
    if (!stored || !passwordMatches) {
      throw new AuthError(
        "REAUTHENTICATION_FAILED",
        "Re-authentication failed.",
      );
    }

    if (
      !this.database.deleteAccountData(
        stored.id,
        this.nowSeconds(),
        randomUUID(),
      )
    ) {
      throw new AuthError(
        "REAUTHENTICATION_FAILED",
        "Re-authentication failed.",
      );
    }
    return { success: true };
  }

  async logout(sessionToken: string | null | undefined): Promise<boolean> {
    if (!sessionToken || sessionToken.length > 512) return false;
    return this.database.deleteSession(hashSessionToken(sessionToken));
  }

  get sessionLifetimeSeconds(): number {
    return this.sessionTtlSeconds;
  }

  private nowSeconds(): number {
    return Math.floor(this.now() / 1000);
  }

  private assertWithinLoginLimit(key: string): void {
    this.pruneAttemptBuckets();
    const bucket = this.attempts.get(key);
    if (bucket && bucket.failures >= this.maxLoginAttempts) {
      throw new AuthError(
        "RATE_LIMITED",
        "Too many login attempts. Try again later.",
      );
    }
  }

  private recordLoginFailure(key: string): void {
    const current = this.attempts.get(key);
    if (
      !current ||
      this.now() - current.windowStartedAt >= this.loginWindowMilliseconds
    ) {
      this.attempts.set(key, { failures: 1, windowStartedAt: this.now() });
      return;
    }
    current.failures += 1;
  }

  private pruneAttemptBuckets(): void {
    const cutoff = this.now() - this.loginWindowMilliseconds;
    for (const [key, bucket] of this.attempts) {
      if (bucket.windowStartedAt <= cutoff) this.attempts.delete(key);
    }

    if (this.attempts.size <= 10_000) return;
    const oldest = [...this.attempts.entries()]
      .sort((left, right) => left[1].windowStartedAt - right[1].windowStartedAt)
      .slice(0, this.attempts.size - 10_000);
    for (const [key] of oldest) this.attempts.delete(key);
  }

  private recordPasswordResetRequest(key: string): boolean {
    const cutoff = this.now() - this.passwordResetWindowMilliseconds;
    for (const [bucketKey, bucket] of this.passwordResetAttempts) {
      if (bucket.windowStartedAt <= cutoff) {
        this.passwordResetAttempts.delete(bucketKey);
      }
    }

    const current = this.passwordResetAttempts.get(key);
    if (!current) {
      this.passwordResetAttempts.set(key, {
        failures: 1,
        windowStartedAt: this.now(),
      });
      return true;
    }
    if (current.failures >= this.maxPasswordResetRequests) return false;
    current.failures += 1;

    if (this.passwordResetAttempts.size > 10_000) {
      const oldestKey = [...this.passwordResetAttempts.entries()].sort(
        (left, right) => left[1].windowStartedAt - right[1].windowStartedAt,
      )[0]?.[0];
      if (oldestKey) this.passwordResetAttempts.delete(oldestKey);
    }
    return true;
  }
}

export function hashSessionToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function hashPasswordResetToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}
