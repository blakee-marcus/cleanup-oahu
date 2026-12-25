import { describe, expect, it } from "vitest";
import { loadAuthConfig } from "@/lib/auth/config";

describe("authentication environment configuration", () => {
  it("enables local developer behavior only outside production by default", () => {
    const development = loadAuthConfig({ NODE_ENV: "development" });
    const production = loadAuthConfig({ NODE_ENV: "production" });

    expect(development).toMatchObject({
      introspectionEnabled: true,
      developerToolsEnabled: true,
      secureCookies: false,
      passwordResetTtlSeconds: 900,
      passwordResetWindowSeconds: 3600,
      maxPasswordResetRequests: 3,
    });
    expect(production).toMatchObject({
      introspectionEnabled: false,
      developerToolsEnabled: false,
      secureCookies: true,
    });
  });

  it("accepts explicit environment overrides but never permits insecure production cookies", () => {
    expect(
      loadAuthConfig({
        NODE_ENV: "production",
        GRAPHQL_INTROSPECTION_ENABLED: "true",
        GRAPHQL_DEVELOPER_TOOLS_ENABLED: "true",
        AUTH_COOKIE_SECURE: "false",
        AUTH_SESSION_TTL_SECONDS: "600",
        AUTH_PASSWORD_RESET_TTL_SECONDS: "1200",
        AUTH_PASSWORD_RESET_WINDOW_SECONDS: "7200",
        AUTH_PASSWORD_RESET_MAX_REQUESTS: "4",
        AUTH_DATABASE_PATH: "/var/lib/cleanup-oahu/auth.sqlite",
      }),
    ).toMatchObject({
      introspectionEnabled: true,
      developerToolsEnabled: true,
      secureCookies: true,
      sessionTtlSeconds: 600,
      passwordResetTtlSeconds: 1200,
      passwordResetWindowSeconds: 7200,
      maxPasswordResetRequests: 4,
      databasePath: "/var/lib/cleanup-oahu/auth.sqlite",
    });
  });

  it("fails closed on malformed security configuration", () => {
    expect(() =>
      loadAuthConfig({
        NODE_ENV: "production",
        GRAPHQL_INTROSPECTION_ENABLED: "maybe",
      }),
    ).toThrow(/GRAPHQL_INTROSPECTION_ENABLED/);
    expect(() =>
      loadAuthConfig({ NODE_ENV: "production", AUTH_SESSION_TTL_SECONDS: "0" }),
    ).toThrow(/AUTH_SESSION_TTL_SECONDS/);
    expect(() =>
      loadAuthConfig({
        NODE_ENV: "production",
        AUTH_PASSWORD_RESET_TTL_SECONDS: "86401",
      }),
    ).toThrow(/AUTH_PASSWORD_RESET_TTL_SECONDS/);
  });
});
