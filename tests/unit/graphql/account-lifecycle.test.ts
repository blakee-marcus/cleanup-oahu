import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { AuthDatabase } from "@/lib/auth/database";
import { executeGraphQL } from "@/graphql/server";
import { AuthService, hashPasswordResetToken } from "@/lib/auth/service";
import type {
  PasswordRecoveryDelivery,
  PasswordRecoveryMessage,
} from "@/lib/auth/recovery-delivery";

class RecordingRecoveryDelivery implements PasswordRecoveryDelivery {
  readonly messages: PasswordRecoveryMessage[] = [];

  async sendPasswordRecovery(message: PasswordRecoveryMessage): Promise<void> {
    this.messages.push(message);
  }
}

class FailingRecoveryDelivery implements PasswordRecoveryDelivery {
  async sendPasswordRecovery(): Promise<void> {
    throw new Error("provider unavailable");
  }
}

describe("account recovery and deletion", () => {
  let database: AuthDatabase;
  let delivery: RecordingRecoveryDelivery;
  let now: number;
  let auth: AuthService;

  beforeEach(() => {
    now = 1_800_000_000_000;
    database = new AuthDatabase(":memory:");
    delivery = new RecordingRecoveryDelivery();
    auth = new AuthService(database, {
      now: () => now,
      bcryptCost: 4,
      passwordResetTtlSeconds: 15 * 60,
      recoveryDelivery: delivery,
    });
  });

  afterEach(() => database.close());

  it("returns the same reset-request result for known and unknown email while storing only a token hash", async () => {
    await auth.signup({
      email: "person@example.com",
      password: "correct horse battery",
    });

    const known = await auth.requestPasswordReset({
      email: " PERSON@example.com ",
      rateLimitKey: "client-a",
    });
    const unknown = await auth.requestPasswordReset({
      email: "unknown@example.com",
      rateLimitKey: "client-b",
    });

    expect(known).toEqual(unknown);
    expect(known).toEqual({ accepted: true });
    expect(delivery.messages).toHaveLength(1);

    const message = delivery.messages[0];
    expect(message).toMatchObject({
      email: "person@example.com",
      expiresAtSeconds: 1_800_000_900,
    });
    expect(message?.token).toMatch(/^[A-Za-z0-9_-]{40,}$/);
    expect(database.findPasswordResetToken(message?.token ?? "")).toBeNull();
    expect(
      database.findPasswordResetToken(
        hashPasswordResetToken(message?.token ?? ""),
      ),
    ).toMatchObject({ expiresAtSeconds: 1_800_000_900 });
  });

  it("rate-limits reset issuance without changing the generic response", async () => {
    const limitedDelivery = new RecordingRecoveryDelivery();
    const limitedAuth = new AuthService(database, {
      now: () => now,
      bcryptCost: 4,
      passwordResetTtlSeconds: 15 * 60,
      passwordResetWindowSeconds: 60 * 60,
      maxPasswordResetRequests: 2,
      recoveryDelivery: limitedDelivery,
    });
    await limitedAuth.signup({
      email: "person@example.com",
      password: "correct horse battery",
    });

    const responses = [];
    for (let request = 0; request < 3; request += 1) {
      responses.push(
        await limitedAuth.requestPasswordReset({
          email: "person@example.com",
          rateLimitKey: "same-client",
        }),
      );
    }

    expect(responses).toEqual([
      { accepted: true },
      { accepted: true },
      { accepted: true },
    ]);
    expect(limitedDelivery.messages).toHaveLength(2);
  });

  it("does not expose provider failures or leave an undelivered token usable", async () => {
    const failingAuth = new AuthService(database, {
      now: () => now,
      bcryptCost: 4,
      recoveryDelivery: new FailingRecoveryDelivery(),
    });
    await failingAuth.signup({
      email: "person@example.com",
      password: "correct horse battery",
    });

    const known = await failingAuth.requestPasswordReset({
      email: "person@example.com",
      rateLimitKey: "known-client",
    });
    const unknown = await failingAuth.requestPasswordReset({
      email: "unknown@example.com",
      rateLimitKey: "unknown-client",
    });

    expect(known).toEqual(unknown);
    expect(database.accountLifecycleSnapshot().passwordResetTokenCount).toBe(0);
  });

  it("consumes a short-lived reset token once and revokes every existing session", async () => {
    await auth.signup({
      email: "person@example.com",
      password: "correct horse battery",
    });
    const firstSession = await auth.login({
      email: "person@example.com",
      password: "correct horse battery",
      rateLimitKey: "first-client",
    });
    const secondSession = await auth.login({
      email: "person@example.com",
      password: "correct horse battery",
      rateLimitKey: "second-client",
    });
    await auth.requestPasswordReset({
      email: "person@example.com",
      rateLimitKey: "reset-client",
    });
    const token = delivery.messages[0]?.token ?? "missing";

    await auth.resetPassword({
      token,
      newPassword: "a completely new password",
    });

    expect(await auth.currentUser(firstSession.sessionToken)).toBeNull();
    expect(await auth.currentUser(secondSession.sessionToken)).toBeNull();
    await expect(
      auth.login({
        email: "person@example.com",
        password: "correct horse battery",
        rateLimitKey: "old-password-client",
      }),
    ).rejects.toMatchObject({ code: "INVALID_CREDENTIALS" });
    await expect(
      auth.login({
        email: "person@example.com",
        password: "a completely new password",
        rateLimitKey: "new-password-client",
      }),
    ).resolves.toMatchObject({ user: { email: "person@example.com" } });
    await expect(
      auth.resetPassword({
        token,
        newPassword: "yet another secure password",
      }),
    ).rejects.toMatchObject({ code: "INVALID_RESET_TOKEN" });
  });

  it("requires password re-authentication and deterministically removes or anonymizes account data", async () => {
    const user = await auth.signup({
      email: "person@example.com",
      password: "correct horse battery",
    });
    const firstSession = await auth.login({
      email: "person@example.com",
      password: "correct horse battery",
      rateLimitKey: "first-client",
    });
    const secondSession = await auth.login({
      email: "person@example.com",
      password: "correct horse battery",
      rateLimitKey: "second-client",
    });
    await auth.requestPasswordReset({
      email: "person@example.com",
      rateLimitKey: "reset-client",
    });
    database.createIssuePin({
      id: "issue-fixture",
      creatorUserId: user.id,
      title: "Retained public issue",
      reporterContact: "private@example.com",
      nowSeconds: Math.floor(now / 1000),
    });
    database.createContribution({
      id: "contribution-fixture",
      userId: user.id,
      issuePinId: "issue-fixture",
      publicNote: "Retained public contribution",
      privateNote: "private volunteer note",
      nowSeconds: Math.floor(now / 1000),
    });
    database.grantBadge({
      id: "badge-fixture",
      userId: user.id,
      badgeKey: "first-cleanup",
      nowSeconds: Math.floor(now / 1000),
    });
    database.recordAuditEvent({
      id: "audit-fixture",
      actorUserId: user.id,
      eventType: "security.login",
      nowSeconds: Math.floor(now / 1000),
      retainUntilSeconds: Math.floor(now / 1000) + 60 * 60 * 24 * 365,
    });

    await expect(
      auth.deleteAccount({
        sessionToken: firstSession.sessionToken,
        password: "wrong password here",
      }),
    ).rejects.toMatchObject({ code: "REAUTHENTICATION_FAILED" });
    expect(await auth.currentUser(firstSession.sessionToken)).toMatchObject({
      id: user.id,
    });

    await expect(
      auth.deleteAccount({
        sessionToken: firstSession.sessionToken,
        password: "correct horse battery",
      }),
    ).resolves.toEqual({ success: true });

    expect(await auth.currentUser(firstSession.sessionToken)).toBeNull();
    expect(await auth.currentUser(secondSession.sessionToken)).toBeNull();
    expect(database.findUserForAuthentication("person@example.com")).toBeNull();
    expect(database.accountLifecycleSnapshot()).toEqual({
      issuePins: [
        {
          creatorUserId: null,
          reporterContact: null,
          title: "Retained public issue",
        },
      ],
      contributions: [
        {
          userId: null,
          privateNote: null,
          publicNote: "Retained public contribution",
        },
      ],
      badgeCount: 0,
      auditRecords: [
        { actorUserId: null, eventType: "security.login" },
        { actorUserId: null, eventType: "account.deleted" },
      ],
      passwordResetTokenCount: 0,
      sessionCount: 0,
    });

    database.deleteExpiredAuditRecords(
      Math.floor(now / 1000) + 60 * 60 * 24 * 365 + 1,
    );
    expect(database.accountLifecycleSnapshot().auditRecords).toEqual([]);
  });

  it("rejects an expired reset token without changing the password", async () => {
    await auth.signup({
      email: "person@example.com",
      password: "correct horse battery",
    });
    await auth.requestPasswordReset({
      email: "person@example.com",
      rateLimitKey: "reset-client",
    });
    const token = delivery.messages[0]?.token ?? "missing";
    now += 15 * 60 * 1000;

    await expect(
      auth.resetPassword({
        token,
        newPassword: "a completely new password",
      }),
    ).rejects.toMatchObject({ code: "INVALID_RESET_TOKEN" });
    await expect(
      auth.login({
        email: "person@example.com",
        password: "correct horse battery",
        rateLimitKey: "login-client",
      }),
    ).resolves.toMatchObject({ user: { email: "person@example.com" } });
  });

  it("exposes generic recovery and authenticated deletion through GraphQL", async () => {
    await auth.signup({
      email: "person@example.com",
      password: "correct horse battery",
    });
    const known = await executeGraphQL({
      query:
        'mutation { requestPasswordReset(email: "person@example.com") { accepted } }',
      authService: auth,
      rateLimitKey: "known-client",
      introspectionEnabled: false,
    });
    const unknown = await executeGraphQL({
      query:
        'mutation { requestPasswordReset(email: "unknown@example.com") { accepted } }',
      authService: auth,
      rateLimitKey: "unknown-client",
      introspectionEnabled: false,
    });
    expect(known.result).toEqual(unknown.result);
    const resetToken = delivery.messages[0]?.token ?? "missing";
    const reset = await executeGraphQL({
      query:
        "mutation Reset($token: String!, $password: String!) { resetPassword(token: $token, newPassword: $password) { success } }",
      variables: {
        token: resetToken,
        password: "a completely new password",
      },
      authService: auth,
      introspectionEnabled: false,
    });
    expect(reset.result).toEqual({
      data: { resetPassword: { success: true } },
    });

    const login = await auth.login({
      email: "person@example.com",
      password: "a completely new password",
      rateLimitKey: "login-client",
    });
    const deletion = await executeGraphQL({
      query:
        'mutation { deleteAccount(password: "a completely new password") { success } }',
      authService: auth,
      sessionToken: login.sessionToken,
      introspectionEnabled: false,
    });
    expect(deletion.result).toEqual({
      data: { deleteAccount: { success: true } },
    });
    expect(deletion.clearSession).toBe(true);
  });
});
