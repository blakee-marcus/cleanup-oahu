import { getOperationAST, parse } from "graphql";
import { z } from "zod";
import type { AuthService } from "@/lib/auth/service";
import { executeGraphQL } from "./server";

const SESSION_COOKIE = "cleanup_oahu_session";
const MAX_BODY_BYTES = 64 * 1024;

const payloadSchema = z.object({
  query: z.string().min(1).max(50_000),
  variables: z.record(z.string(), z.unknown()).optional(),
  operationName: z.string().max(256).optional(),
});

export interface GraphQLHttpOptions {
  authService: AuthService;
  introspectionEnabled: boolean;
  developerToolsEnabled: boolean;
  secureCookies: boolean;
}

export async function handleGraphQLRequest(
  request: Request,
  options: GraphQLHttpOptions,
): Promise<Response> {
  if (request.method === "GET") return handleGet(request, options);
  if (request.method !== "POST")
    return errorResponse(405, "Method not allowed.");

  if (
    !request.headers
      .get("content-type")
      ?.toLowerCase()
      .startsWith("application/json")
  ) {
    return errorResponse(415, "Content-Type must be application/json.");
  }

  const contentLength = Number(request.headers.get("content-length") ?? 0);
  if (Number.isFinite(contentLength) && contentLength > MAX_BODY_BYTES) {
    return errorResponse(413, "Request body is too large.");
  }

  let rawBody: string;
  try {
    rawBody = await request.text();
  } catch {
    return errorResponse(400, "Invalid request body.");
  }
  if (Buffer.byteLength(rawBody, "utf8") > MAX_BODY_BYTES) {
    return errorResponse(413, "Request body is too large.");
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(rawBody);
  } catch {
    return errorResponse(400, "Invalid JSON body.");
  }

  const payload = payloadSchema.safeParse(parsedJson);
  if (!payload.success) return errorResponse(400, "Invalid GraphQL request.");

  return executeHttpGraphQL(request, options, payload.data);
}

async function handleGet(
  request: Request,
  options: GraphQLHttpOptions,
): Promise<Response> {
  if (!options.developerToolsEnabled)
    return errorResponse(405, "GET queries are disabled.");

  const url = new URL(request.url);
  const query = url.searchParams.get("query");
  if (!query || query.length > 50_000)
    return errorResponse(400, "A query is required.");

  let operation;
  try {
    operation = getOperationAST(
      parse(query),
      url.searchParams.get("operationName") ?? undefined,
    );
  } catch {
    return errorResponse(400, "Invalid GraphQL query.");
  }
  if (!operation || operation.operation !== "query") {
    return errorResponse(405, "Mutations require POST.");
  }

  return executeHttpGraphQL(request, options, {
    query,
    operationName: url.searchParams.get("operationName") ?? undefined,
  });
}

async function executeHttpGraphQL(
  request: Request,
  options: GraphQLHttpOptions,
  payload: {
    query: string;
    variables?: Record<string, unknown>;
    operationName?: string;
  },
): Promise<Response> {
  const sessionToken = readCookie(
    request.headers.get("cookie"),
    SESSION_COOKIE,
  );
  const execution = await executeGraphQL({
    ...payload,
    authService: options.authService,
    sessionToken,
    rateLimitKey: clientRateLimitKey(request),
    introspectionEnabled: options.introspectionEnabled,
  });

  const headers = responseHeaders();
  if (execution.sessionToken) {
    headers.set(
      "set-cookie",
      serializeSessionCookie(
        execution.sessionToken,
        options.authService.sessionLifetimeSeconds,
        options.secureCookies,
      ),
    );
  } else if (execution.clearSession) {
    headers.set("set-cookie", clearSessionCookie(options.secureCookies));
  }

  return new Response(JSON.stringify(execution.result), {
    status: 200,
    headers,
  });
}

function readCookie(header: string | null, name: string): string | undefined {
  if (!header) return undefined;
  for (const part of header.split(";")) {
    const [cookieName, ...valueParts] = part.trim().split("=");
    if (cookieName === name) return valueParts.join("=");
  }
  return undefined;
}

function serializeSessionCookie(
  token: string,
  maxAge: number,
  secure: boolean,
): string {
  return [
    `${SESSION_COOKIE}=${token}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Strict",
    `Max-Age=${maxAge}`,
    secure ? "Secure" : null,
  ]
    .filter(Boolean)
    .join("; ");
}

function clearSessionCookie(secure: boolean): string {
  return [
    `${SESSION_COOKIE}=`,
    "Path=/",
    "HttpOnly",
    "SameSite=Strict",
    "Max-Age=0",
    secure ? "Secure" : null,
  ]
    .filter(Boolean)
    .join("; ");
}

function clientRateLimitKey(request: Request): string {
  const forwarded = request.headers
    .get("x-forwarded-for")
    ?.split(",")[0]
    ?.trim();
  return (forwarded || "unknown-client").slice(0, 256);
}

function responseHeaders(): Headers {
  return new Headers({
    "cache-control": "no-store",
    "content-type": "application/json; charset=utf-8",
    "x-content-type-options": "nosniff",
  });
}

function errorResponse(status: number, message: string): Response {
  return new Response(JSON.stringify({ error: message }), {
    status,
    headers: responseHeaders(),
  });
}
