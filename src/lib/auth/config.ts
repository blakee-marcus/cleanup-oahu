import { join } from "node:path";

export interface AuthConfig {
  databasePath: string;
  sessionTtlSeconds: number;
  bcryptCost: number;
  loginWindowSeconds: number;
  maxLoginAttempts: number;
  passwordResetTtlSeconds: number;
  passwordResetWindowSeconds: number;
  maxPasswordResetRequests: number;
  introspectionEnabled: boolean;
  developerToolsEnabled: boolean;
  secureCookies: boolean;
}

type Environment = Record<string, string | undefined>;

export function loadAuthConfig(
  environment: Environment = process.env,
): AuthConfig {
  const production = environment.NODE_ENV === "production";

  return {
    databasePath:
      environment.AUTH_DATABASE_PATH ??
      join(process.cwd(), ".data", "auth.sqlite"),
    sessionTtlSeconds: parseInteger(
      "AUTH_SESSION_TTL_SECONDS",
      environment.AUTH_SESSION_TTL_SECONDS,
      60 * 60 * 24 * 30,
      300,
      60 * 60 * 24 * 365,
    ),
    bcryptCost: parseInteger(
      "AUTH_BCRYPT_COST",
      environment.AUTH_BCRYPT_COST,
      12,
      10,
      15,
    ),
    loginWindowSeconds: parseInteger(
      "AUTH_LOGIN_WINDOW_SECONDS",
      environment.AUTH_LOGIN_WINDOW_SECONDS,
      15 * 60,
      60,
      60 * 60 * 24,
    ),
    maxLoginAttempts: parseInteger(
      "AUTH_LOGIN_MAX_ATTEMPTS",
      environment.AUTH_LOGIN_MAX_ATTEMPTS,
      5,
      1,
      100,
    ),
    passwordResetTtlSeconds: parseInteger(
      "AUTH_PASSWORD_RESET_TTL_SECONDS",
      environment.AUTH_PASSWORD_RESET_TTL_SECONDS,
      15 * 60,
      300,
      60 * 60 * 24,
    ),
    passwordResetWindowSeconds: parseInteger(
      "AUTH_PASSWORD_RESET_WINDOW_SECONDS",
      environment.AUTH_PASSWORD_RESET_WINDOW_SECONDS,
      60 * 60,
      60,
      60 * 60 * 24,
    ),
    maxPasswordResetRequests: parseInteger(
      "AUTH_PASSWORD_RESET_MAX_REQUESTS",
      environment.AUTH_PASSWORD_RESET_MAX_REQUESTS,
      3,
      1,
      100,
    ),
    introspectionEnabled: parseBoolean(
      "GRAPHQL_INTROSPECTION_ENABLED",
      environment.GRAPHQL_INTROSPECTION_ENABLED,
      !production,
    ),
    developerToolsEnabled: parseBoolean(
      "GRAPHQL_DEVELOPER_TOOLS_ENABLED",
      environment.GRAPHQL_DEVELOPER_TOOLS_ENABLED,
      !production,
    ),
    secureCookies:
      production ||
      parseBoolean("AUTH_COOKIE_SECURE", environment.AUTH_COOKIE_SECURE, false),
  };
}

function parseBoolean(
  name: string,
  value: string | undefined,
  fallback: boolean,
): boolean {
  if (value === undefined) return fallback;
  if (value === "true") return true;
  if (value === "false") return false;
  throw new Error(`${name} must be either "true" or "false".`);
}

function parseInteger(
  name: string,
  value: string | undefined,
  fallback: number,
  minimum: number,
  maximum: number,
): number {
  if (value === undefined) return fallback;
  if (!/^\d+$/.test(value)) {
    throw new Error(
      `${name} must be an integer between ${minimum} and ${maximum}.`,
    );
  }
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed < minimum || parsed > maximum) {
    throw new Error(
      `${name} must be an integer between ${minimum} and ${maximum}.`,
    );
  }
  return parsed;
}
