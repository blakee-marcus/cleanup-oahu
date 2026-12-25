import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { AuthDatabase } from "@/lib/auth/database";
import { AuthService } from "@/lib/auth/service";
import { handleGraphQLRequest } from "@/graphql/http";

const endpoint = "http://localhost/api/graphql";

function request(body: object, cookie?: string): Request {
  const headers = new Headers({ "content-type": "application/json" });
  if (cookie) headers.set("cookie", cookie);
  return new Request(endpoint, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
  });
}

describe("GraphQL HTTP authentication boundary", () => {
  let database: AuthDatabase;
  let auth: AuthService;

  beforeEach(() => {
    database = new AuthDatabase(":memory:");
    auth = new AuthService(database, { bcryptCost: 4, sessionTtlSeconds: 60 });
  });

  afterEach(() => database.close());

  it("uses an HTTP-only same-site cookie without returning the session credential", async () => {
    await handleGraphQLRequest(
      request({
        query:
          'mutation { signup(email: "person@example.com", password: "correct horse battery") { user { id } } }',
      }),
      {
        authService: auth,
        introspectionEnabled: false,
        developerToolsEnabled: false,
        secureCookies: true,
      },
    );

    const login = await handleGraphQLRequest(
      request({
        query:
          'mutation { login(email: "person@example.com", password: "correct horse battery") { user { email } } }',
      }),
      {
        authService: auth,
        introspectionEnabled: false,
        developerToolsEnabled: false,
        secureCookies: true,
      },
    );
    const body = await login.text();
    const setCookie = login.headers.get("set-cookie") ?? "";

    expect(login.status).toBe(200);
    expect(setCookie).toMatch(/^cleanup_oahu_session=[A-Za-z0-9_-]+;/);
    expect(setCookie).toContain("HttpOnly");
    expect(setCookie).toContain("SameSite=Strict");
    expect(setCookie).toContain("Secure");
    expect(setCookie).toContain("Path=/");
    expect(setCookie).toContain("Max-Age=60");
    expect(body).not.toContain(
      setCookie.split(";")[0]?.split("=")[1] ?? "impossible",
    );
  });

  it("reads currentUser from the cookie and clears it after logout", async () => {
    await handleGraphQLRequest(
      request({
        query:
          'mutation { signup(email: "person@example.com", password: "correct horse battery") { user { id } } }',
      }),
      {
        authService: auth,
        introspectionEnabled: false,
        developerToolsEnabled: false,
        secureCookies: false,
      },
    );
    const login = await handleGraphQLRequest(
      request({
        query:
          'mutation { login(email: "person@example.com", password: "correct horse battery") { user { id } } }',
      }),
      {
        authService: auth,
        introspectionEnabled: false,
        developerToolsEnabled: false,
        secureCookies: false,
      },
    );
    const cookiePair = login.headers.get("set-cookie")?.split(";")[0];
    expect(cookiePair).toBeTruthy();

    const identity = await handleGraphQLRequest(
      request({ query: "query { currentUser { email } }" }, cookiePair),
      {
        authService: auth,
        introspectionEnabled: false,
        developerToolsEnabled: false,
        secureCookies: false,
      },
    );
    expect(await identity.json()).toEqual({
      data: { currentUser: { email: "person@example.com" } },
    });

    const logout = await handleGraphQLRequest(
      request({ query: "mutation { logout { success } }" }, cookiePair),
      {
        authService: auth,
        introspectionEnabled: false,
        developerToolsEnabled: false,
        secureCookies: false,
      },
    );
    expect(logout.headers.get("set-cookie")).toContain("Max-Age=0");

    const afterLogout = await handleGraphQLRequest(
      request({ query: "query { currentUser { email } }" }, cookiePair),
      {
        authService: auth,
        introspectionEnabled: false,
        developerToolsEnabled: false,
        secureCookies: false,
      },
    );
    expect(await afterLogout.json()).toEqual({ data: { currentUser: null } });
  });

  it("clears the browser session after password-confirmed account deletion", async () => {
    const options = {
      authService: auth,
      introspectionEnabled: false,
      developerToolsEnabled: false,
      secureCookies: true,
    };
    await handleGraphQLRequest(
      request({
        query:
          'mutation { signup(email: "person@example.com", password: "correct horse battery") { user { id } } }',
      }),
      options,
    );
    const login = await handleGraphQLRequest(
      request({
        query:
          'mutation { login(email: "person@example.com", password: "correct horse battery") { user { id } } }',
      }),
      options,
    );
    const cookiePair = login.headers.get("set-cookie")?.split(";")[0];

    const deletion = await handleGraphQLRequest(
      request(
        {
          query:
            'mutation { deleteAccount(password: "correct horse battery") { success } }',
        },
        cookiePair,
      ),
      options,
    );

    expect(await deletion.json()).toEqual({
      data: { deleteAccount: { success: true } },
    });
    expect(deletion.headers.get("set-cookie")).toContain("Max-Age=0");
    expect(deletion.headers.get("set-cookie")).toContain("Secure");
  });

  it("rejects non-JSON requests and malformed payloads without echoing secrets", async () => {
    const wrongType = await handleGraphQLRequest(
      new Request(endpoint, { method: "POST", body: "password=do-not-echo" }),
      {
        authService: auth,
        introspectionEnabled: false,
        developerToolsEnabled: false,
        secureCookies: false,
      },
    );
    const malformed = await handleGraphQLRequest(
      new Request(endpoint, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: '{"password":"do-not-echo"',
      }),
      {
        authService: auth,
        introspectionEnabled: false,
        developerToolsEnabled: false,
        secureCookies: false,
      },
    );

    expect(wrongType.status).toBe(415);
    expect(malformed.status).toBe(400);
    expect(await malformed.text()).not.toContain("do-not-echo");
  });

  it("gates GET developer queries and never permits mutations over GET", async () => {
    const queryUrl = `${endpoint}?query=${encodeURIComponent("query { currentUser { id } }")}`;
    const mutationUrl = `${endpoint}?query=${encodeURIComponent("mutation { logout { success } }")}`;

    const disabled = await handleGraphQLRequest(new Request(queryUrl), {
      authService: auth,
      introspectionEnabled: false,
      developerToolsEnabled: false,
      secureCookies: false,
    });
    const enabled = await handleGraphQLRequest(new Request(queryUrl), {
      authService: auth,
      introspectionEnabled: false,
      developerToolsEnabled: true,
      secureCookies: false,
    });
    const mutation = await handleGraphQLRequest(new Request(mutationUrl), {
      authService: auth,
      introspectionEnabled: false,
      developerToolsEnabled: true,
      secureCookies: false,
    });

    expect(disabled.status).toBe(405);
    expect(enabled.status).toBe(200);
    expect(mutation.status).toBe(405);
  });
});
