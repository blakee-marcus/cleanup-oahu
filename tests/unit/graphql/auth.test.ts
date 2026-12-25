import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { AuthDatabase } from "@/lib/auth/database";
import { AuthError, AuthService } from "@/lib/auth/service";
import { executeGraphQL } from "@/graphql/server";

const SIGNUP = `
  mutation Signup($email: String!, $password: String!) {
    signup(email: $email, password: $password) {
      user { id email createdAt updatedAt }
    }
  }
`;

const LOGIN = `
  mutation Login($email: String!, $password: String!) {
    login(email: $email, password: $password) {
      user { id email }
    }
  }
`;

function expectAuthError(code: string, message?: string) {
  return (error: unknown) =>
    error instanceof AuthError &&
    error.code === code &&
    (message === undefined || error.message === message);
}

describe("User authentication foundation", () => {
  let database: AuthDatabase;
  let now: number;
  let auth: AuthService;

  beforeEach(() => {
    now = 1_800_000_000_000;
    database = new AuthDatabase(":memory:");
    auth = new AuthService(database, {
      now: () => now,
      bcryptCost: 4,
      sessionTtlSeconds: 60,
      loginWindowSeconds: 900,
      maxLoginAttempts: 3,
    });
  });

  afterEach(() => database.close());

  it("applies lifecycle migrations with a normalized unique User email", async () => {
    expect(database.appliedMigrationVersions()).toEqual([1, 2, 3]);

    await auth.signup({
      email: "  Person@Example.COM ",
      password: "correct horse battery",
    });
    await expect(
      auth.signup({
        email: "person@example.com",
        password: "another secure password",
      }),
    ).rejects.toSatisfy(expectAuthError("ACCOUNT_CREATION_FAILED"));

    expect(() =>
      database.insertUser({
        id: "invalid-normalization",
        email: "Upper@Example.com",
        passwordHash: "not-used-by-the-public-api",
        nowSeconds: 1,
      }),
    ).toThrow();
  });

  it("hashes signup passwords and never persists plaintext credentials", async () => {
    const password = "correct horse battery";
    const user = await auth.signup({ email: " Person@Example.COM ", password });
    const stored = database.findUserForAuthentication("person@example.com");

    expect(user).toMatchObject({ email: "person@example.com" });
    expect(user).not.toHaveProperty("passwordHash");
    expect(stored?.passwordHash).toMatch(/^\$2[aby]\$/);
    expect(stored?.passwordHash).not.toContain(password);
  });

  it("rejects duplicate signup and malformed signup input", async () => {
    await auth.signup({
      email: "person@example.com",
      password: "correct horse battery",
    });

    await expect(
      auth.signup({
        email: "PERSON@example.com",
        password: "another secure password",
      }),
    ).rejects.toSatisfy(expectAuthError("ACCOUNT_CREATION_FAILED"));
    await expect(
      auth.signup({ email: "not-an-email", password: "correct horse battery" }),
    ).rejects.toSatisfy(expectAuthError("INVALID_INPUT"));
    await expect(
      auth.signup({ email: "new@example.com", password: "too-short" }),
    ).rejects.toSatisfy(expectAuthError("INVALID_INPUT"));
    await expect(
      auth.signup({ email: "new@example.com", password: "é".repeat(40) }),
    ).rejects.toSatisfy(expectAuthError("INVALID_INPUT"));
  });

  it("logs in with correct credentials and uses one generic failure otherwise", async () => {
    await auth.signup({
      email: "person@example.com",
      password: "correct horse battery",
    });

    const login = await auth.login({
      email: "PERSON@example.com",
      password: "correct horse battery",
      rateLimitKey: "127.0.0.1",
    });
    expect(login.user.email).toBe("person@example.com");
    expect(login.sessionToken).toMatch(/^[A-Za-z0-9_-]{40,}$/);

    await expect(
      auth.login({
        email: "person@example.com",
        password: "wrong password here",
        rateLimitKey: "127.0.0.2",
      }),
    ).rejects.toSatisfy(
      expectAuthError("INVALID_CREDENTIALS", "Invalid email or password."),
    );
    await expect(
      auth.login({
        email: "unknown@example.com",
        password: "wrong password here",
        rateLimitKey: "127.0.0.3",
      }),
    ).rejects.toSatisfy(
      expectAuthError("INVALID_CREDENTIALS", "Invalid email or password."),
    );
  });

  it("bounds repeated login failures without revealing account existence", async () => {
    await auth.signup({
      email: "person@example.com",
      password: "correct horse battery",
    });

    for (let attempt = 0; attempt < 3; attempt += 1) {
      await expect(
        auth.login({
          email: "person@example.com",
          password: "wrong password here",
          rateLimitKey: "same-client",
        }),
      ).rejects.toSatisfy(expectAuthError("INVALID_CREDENTIALS"));
    }

    await expect(
      auth.login({
        email: "person@example.com",
        password: "correct horse battery",
        rateLimitKey: "same-client",
      }),
    ).rejects.toSatisfy(
      expectAuthError(
        "RATE_LIMITED",
        "Too many login attempts. Try again later.",
      ),
    );
  });

  it("rejects invalid and expired sessions and invalidates logout immediately", async () => {
    await auth.signup({
      email: "person@example.com",
      password: "correct horse battery",
    });
    const { sessionToken } = await auth.login({
      email: "person@example.com",
      password: "correct horse battery",
      rateLimitKey: "client",
    });

    expect((await auth.currentUser(sessionToken))?.email).toBe(
      "person@example.com",
    );
    expect(await auth.currentUser("not-a-valid-session")).toBeNull();

    now += 61_000;
    expect(await auth.currentUser(sessionToken)).toBeNull();

    const second = await auth.login({
      email: "person@example.com",
      password: "correct horse battery",
      rateLimitKey: "another-client",
    });
    expect(await auth.logout(second.sessionToken)).toBe(true);
    expect(await auth.currentUser(second.sessionToken)).toBeNull();
  });

  it("keeps password hashes outside the GraphQL schema and redacts submitted secrets", async () => {
    const password = "correct horse battery";
    const signup = await executeGraphQL({
      query: SIGNUP,
      variables: { email: "person@example.com", password },
      authService: auth,
      introspectionEnabled: false,
    });
    const serializedSignup = JSON.stringify(signup.result);

    expect(signup.result.errors).toBeUndefined();
    expect(serializedSignup).not.toContain(password);
    expect(serializedSignup).not.toContain("passwordHash");

    const invalidLogin = await executeGraphQL({
      query: LOGIN,
      variables: {
        email: "person@example.com",
        password: "definitely wrong password",
      },
      authService: auth,
      introspectionEnabled: false,
    });
    const serializedFailure = JSON.stringify(invalidLogin.result);

    expect(serializedFailure).toContain("Invalid email or password.");
    expect(serializedFailure).not.toContain("definitely wrong password");
    expect(serializedFailure).not.toContain("bcrypt");
  });

  it("sets a session only after login, resolves currentUser, and clears it on logout", async () => {
    await executeGraphQL({
      query: SIGNUP,
      variables: {
        email: "person@example.com",
        password: "correct horse battery",
      },
      authService: auth,
      introspectionEnabled: false,
    });

    const login = await executeGraphQL({
      query: LOGIN,
      variables: {
        email: "person@example.com",
        password: "correct horse battery",
      },
      authService: auth,
      introspectionEnabled: false,
    });
    expect(login.sessionToken).toBeTruthy();

    const identity = await executeGraphQL({
      query: "query { currentUser { email } }",
      authService: auth,
      sessionToken: login.sessionToken,
      introspectionEnabled: false,
    });
    expect(identity.result.data).toEqual({
      currentUser: { email: "person@example.com" },
    });

    const logout = await executeGraphQL({
      query: "mutation { logout { success } }",
      authService: auth,
      sessionToken: login.sessionToken,
      introspectionEnabled: false,
    });
    expect(logout.clearSession).toBe(true);

    const afterLogout = await executeGraphQL({
      query: "query { currentUser { email } }",
      authService: auth,
      sessionToken: login.sessionToken,
      introspectionEnabled: false,
    });
    expect(afterLogout.result.data).toEqual({ currentUser: null });
  });

  it("gates GraphQL introspection explicitly", async () => {
    const query = "query { __schema { queryType { name } } }";
    const disabled = await executeGraphQL({
      query,
      authService: auth,
      introspectionEnabled: false,
    });
    const enabled = await executeGraphQL({
      query,
      authService: auth,
      introspectionEnabled: true,
    });

    expect(disabled.result.errors?.[0]?.message).toMatch(/introspection/i);
    expect(enabled.result.data).toEqual({
      __schema: { queryType: { name: "Query" } },
    });
  });
});
