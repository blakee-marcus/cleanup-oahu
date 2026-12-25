import { handleGraphQLRequest } from "@/graphql/http";
import { loadAuthConfig } from "@/lib/auth/config";
import { AuthDatabase } from "@/lib/auth/database";
import { AuthService } from "@/lib/auth/service";

interface AuthRuntime {
  authService: AuthService;
  introspectionEnabled: boolean;
  developerToolsEnabled: boolean;
  secureCookies: boolean;
}

let runtime: AuthRuntime | undefined;

function getRuntime(): AuthRuntime {
  if (runtime) return runtime;

  const config = loadAuthConfig();
  const database = new AuthDatabase(config.databasePath);
  const authService = new AuthService(database, {
    bcryptCost: config.bcryptCost,
    sessionTtlSeconds: config.sessionTtlSeconds,
    loginWindowSeconds: config.loginWindowSeconds,
    maxLoginAttempts: config.maxLoginAttempts,
    passwordResetTtlSeconds: config.passwordResetTtlSeconds,
    passwordResetWindowSeconds: config.passwordResetWindowSeconds,
    maxPasswordResetRequests: config.maxPasswordResetRequests,
  });

  runtime = {
    authService,
    introspectionEnabled: config.introspectionEnabled,
    developerToolsEnabled: config.developerToolsEnabled,
    secureCookies: config.secureCookies,
  };
  return runtime;
}

export async function GET(request: Request): Promise<Response> {
  return handleGraphQLRequest(request, getRuntime());
}

export async function POST(request: Request): Promise<Response> {
  return handleGraphQLRequest(request, getRuntime());
}
