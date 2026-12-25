import {
  buildSchema,
  GraphQLError,
  graphql,
  NoSchemaIntrospectionCustomRule,
  specifiedRules,
  type ExecutionResult,
} from "graphql";
import { AuthError, type AuthService } from "@/lib/auth/service";
import { typeDefs } from "./schema";

const schema = buildSchema(typeDefs);

interface ResolverContext {
  authService: AuthService;
  sessionToken?: string;
  rateLimitKey?: string;
  issuedSessionToken?: string;
  clearSession?: boolean;
}

const rootValue = {
  signup: async (
    args: { email: string; password: string },
    context: ResolverContext,
  ) => ({ user: await context.authService.signup(args) }),

  login: async (
    args: { email: string; password: string },
    context: ResolverContext,
  ) => {
    const login = await context.authService.login({
      ...args,
      rateLimitKey: context.rateLimitKey,
    });
    context.issuedSessionToken = login.sessionToken;
    return { user: login.user };
  },

  logout: async (_args: object, context: ResolverContext) => {
    await context.authService.logout(context.sessionToken);
    context.clearSession = true;
    return { success: true };
  },

  requestPasswordReset: async (
    args: { email: string },
    context: ResolverContext,
  ) =>
    context.authService.requestPasswordReset({
      ...args,
      rateLimitKey: context.rateLimitKey,
    }),

  resetPassword: async (
    args: { token: string; newPassword: string },
    context: ResolverContext,
  ) => context.authService.resetPassword(args),

  deleteAccount: async (
    args: { password: string },
    context: ResolverContext,
  ) => {
    const result = await context.authService.deleteAccount({
      sessionToken: context.sessionToken,
      password: args.password,
    });
    context.clearSession = true;
    return result;
  },

  currentUser: async (_args: object, context: ResolverContext) =>
    context.authService.currentUser(context.sessionToken),
};

export interface ExecuteGraphQLOptions {
  query: string;
  variables?: Record<string, unknown>;
  operationName?: string;
  authService: AuthService;
  sessionToken?: string;
  rateLimitKey?: string;
  introspectionEnabled: boolean;
}

export interface ExecuteGraphQLResult {
  result: ExecutionResult;
  sessionToken?: string;
  clearSession: boolean;
}

export async function executeGraphQL(
  options: ExecuteGraphQLOptions,
): Promise<ExecuteGraphQLResult> {
  const context: ResolverContext = {
    authService: options.authService,
    sessionToken: options.sessionToken,
    rateLimitKey: options.rateLimitKey,
  };

  const result = await graphql({
    schema,
    source: options.query,
    rootValue,
    contextValue: context,
    variableValues: options.variables,
    operationName: options.operationName,
    rules: options.introspectionEnabled
      ? specifiedRules
      : [...specifiedRules, NoSchemaIntrospectionCustomRule],
  });

  return {
    result: sanitizeExecutionResult(result),
    sessionToken: context.issuedSessionToken,
    clearSession: context.clearSession ?? false,
  };
}

function sanitizeExecutionResult(result: ExecutionResult): ExecutionResult {
  if (!result.errors) return result;

  return {
    ...result,
    errors: result.errors.map((error) => {
      if (error.originalError instanceof AuthError) {
        return new GraphQLError(error.originalError.message, {
          nodes: error.nodes,
          path: error.path,
          extensions: { code: error.originalError.code },
        });
      }

      if (!error.originalError) return error;

      return new GraphQLError("Internal server error.", {
        nodes: error.nodes,
        path: error.path,
        extensions: { code: "INTERNAL_SERVER_ERROR" },
      });
    }),
  };
}
