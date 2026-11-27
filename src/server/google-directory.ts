import { NextResponse } from "next/server";
import { decryptCalendarToken, encryptCalendarToken } from "@/src/lib/google-calendar-crypto";
import { mainAppOrigin } from "@/src/lib/hosts";
import { prisma } from "@/src/lib/prisma";
import { YOUTUBE_CONNECT_PATH, credentialSecret, youtubeRedirectUri } from "@/src/server/youtube-credential";

/**
 * Admin → Add person → Connect school Google: an admin's school account, used only to search the
 * school directory by name or email (People API searchDirectoryPeople). Stored as its own row
 * ("directory") in the GoogleCalendarCredential table, encrypted like the Calendar token, and
 * connected through the same OAuth client and its one registered redirect (/api/admin/youtube/callback,
 * told apart by the state's purpose "directory"). Errors never include tokens or Google's raw responses.
 */

export const GOOGLE_DIRECTORY_SCOPE = "https://www.googleapis.com/auth/directory.readonly";
const SCOPES = [GOOGLE_DIRECTORY_SCOPE, "openid", "email"];
export const GOOGLE_DIRECTORY_CONNECT_COOKIE = "infocus_gdir_connect";
const CREDENTIAL_ID = "directory";
const REQUEST_TIMEOUT_MS = 15_000;
const SEARCH_PAGE_SIZE = 8;

export class GoogleDirectoryError extends Error {}

export type DirectoryPerson = { name: string | null; email: string; photoUrl: string | null };

export const GOOGLE_DIRECTORY_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production" || process.env.VERCEL === "1",
  sameSite: "lax" as const,
  path: YOUTUBE_CONNECT_PATH
};

function oauthClient() {
  const clientId = process.env.YOUTUBE_CLIENT_ID?.trim();
  const clientSecret = process.env.YOUTUBE_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) {
    throw new GoogleDirectoryError("Google sign-in isn't configured (YOUTUBE_CLIENT_ID, YOUTUBE_CLIENT_SECRET).");
  }
  return { clientId, clientSecret };
}

async function googleFetch(url: string, init: RequestInit, failure: string) {
  try {
    return await fetch(url, { ...init, cache: "no-store", signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
  } catch {
    throw new GoogleDirectoryError(failure);
  }
}

/** Back to Admin with the outcome (`?directory=connected`, or `?directory=error&directoryMessage=…`). */
export function adminDirectoryResultUrl(message?: string) {
  const url = new URL("/admin", mainAppOrigin());
  url.searchParams.set("directory", message ? "error" : "connected");
  if (message) url.searchParams.set("directoryMessage", message);
  return url.toString();
}

/** Consent for reading the school directory only (plus the account's email), offline for a refresh token. */
export function directoryConsentUrl(state: string) {
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.search = new URLSearchParams({
    client_id: oauthClient().clientId,
    redirect_uri: youtubeRedirectUri(),
    response_type: "code",
    scope: SCOPES.join(" "),
    access_type: "offline",
    prompt: "consent",
    include_granted_scopes: "false",
    state
  }).toString();
  return url.toString();
}

async function accountEmail(accessToken: string) {
  const response = await googleFetch(
    "https://openidconnect.googleapis.com/v1/userinfo",
    { headers: { Authorization: `Bearer ${accessToken}` } },
    "Couldn't reach Google to read the account. Try again."
  );
  const body = response.ok ? ((await response.json()) as { email?: unknown }) : {};
  if (typeof body.email !== "string" || !body.email) throw new GoogleDirectoryError("Google didn't say which account this is. Try again.");
  return body.email.toLowerCase();
}

async function connectDirectoryWithCode(code: string, userId: string) {
  const { clientId, clientSecret } = oauthClient();
  const response = await googleFetch(
    "https://oauth2.googleapis.com/token",
    {
      method: "POST",
      body: new URLSearchParams({ code, client_id: clientId, client_secret: clientSecret, redirect_uri: youtubeRedirectUri(), grant_type: "authorization_code" })
    },
    "Couldn't reach Google to finish connecting. Try again."
  );
  if (!response.ok) throw new GoogleDirectoryError(`Google didn't accept the sign-in (HTTP ${response.status}). Try again.`);
  const body = (await response.json()) as { access_token?: unknown; refresh_token?: unknown; scope?: unknown };
  if (typeof body.access_token !== "string" || typeof body.refresh_token !== "string") {
    throw new GoogleDirectoryError("Google didn't return lasting access. Try again and allow every permission.");
  }
  const granted = typeof body.scope === "string" ? body.scope.split(" ") : [];
  if (!granted.includes(GOOGLE_DIRECTORY_SCOPE)) {
    throw new GoogleDirectoryError("Allow access to the school directory when Google asks, then try again.");
  }
  const email = await accountEmail(body.access_token);
  const data = {
    refreshToken: encryptCalendarToken(body.refresh_token, credentialSecret()),
    accountEmail: email,
    scopes: granted.join(" "),
    connectedByUserId: userId,
    connectedAt: new Date()
  };
  await prisma.googleCalendarCredential.upsert({ where: { id: CREDENTIAL_ID }, update: data, create: { id: CREDENTIAL_ID, ...data } });
  cachedToken = null;
}

/** Finishes the shared callback for a directory connect (state already verified with purpose "directory"). */
export async function finishGoogleDirectoryConnect(params: URLSearchParams, userId: string) {
  const finish = (message?: string) => {
    const response = NextResponse.redirect(adminDirectoryResultUrl(message));
    response.cookies.set(GOOGLE_DIRECTORY_CONNECT_COOKIE, "", { ...GOOGLE_DIRECTORY_COOKIE_OPTIONS, maxAge: 0 });
    return response;
  };
  if (params.get("error") === "access_denied") {
    return finish("Google didn't allow it. If it said your school blocks this app, ask the district to allow it or use a staff account.");
  }
  if (params.get("error")) return finish("Google sign-in was cancelled. Nothing changed.");
  const code = params.get("code");
  if (!code) return finish("Google didn't send a sign-in code. Try again.");
  try {
    await connectDirectoryWithCode(code, userId);
    return finish();
  } catch (error) {
    if (error instanceof GoogleDirectoryError) return finish(error.message);
    console.error("Google directory connect failed", error instanceof Error ? error.name : "unknown");
    return finish("Couldn't save the school directory connection. Try again.");
  }
}

export async function googleDirectoryConnection() {
  const row = await prisma.googleCalendarCredential.findUnique({
    where: { id: CREDENTIAL_ID },
    select: { accountEmail: true, connectedAt: true }
  });
  return row ? { accountEmail: row.accountEmail, connectedAt: row.connectedAt } : null;
}

export async function disconnectGoogleDirectory() {
  await prisma.googleCalendarCredential.deleteMany({ where: { id: CREDENTIAL_ID } });
  cachedToken = null;
}

// One access token per isolate, reused until shortly before it expires, so typing doesn't refresh on every key.
let cachedToken: { token: string; expiresAt: number } | null = null;

async function directoryAccessToken(now = Date.now()) {
  if (cachedToken && cachedToken.expiresAt > now) return cachedToken.token;
  const row = await prisma.googleCalendarCredential.findUnique({ where: { id: CREDENTIAL_ID } });
  if (!row) return null;
  const refreshToken = decryptCalendarToken(row.refreshToken, credentialSecret());
  if (!refreshToken) throw new GoogleDirectoryError("The school directory connection can't be read. Connect it again.");
  const { clientId, clientSecret } = oauthClient();
  const response = await googleFetch(
    "https://oauth2.googleapis.com/token",
    {
      method: "POST",
      body: new URLSearchParams({ client_id: clientId, client_secret: clientSecret, refresh_token: refreshToken, grant_type: "refresh_token" })
    },
    "Couldn't reach Google."
  );
  if (!response.ok) {
    const reason = await response.json().then((body: { error?: unknown }) => body.error, () => undefined);
    if (reason === "invalid_grant") throw new GoogleDirectoryError("The school directory connection expired. Connect it again.");
    throw new GoogleDirectoryError(`Google refused the school directory connection (HTTP ${response.status}).`);
  }
  const body = (await response.json()) as { access_token?: unknown; expires_in?: unknown };
  if (typeof body.access_token !== "string") throw new GoogleDirectoryError("Google returned no access token.");
  const lifetimeMs = (typeof body.expires_in === "number" ? body.expires_in : 3600) * 1000;
  cachedToken = { token: body.access_token, expiresAt: now + lifetimeMs - 60_000 };
  return body.access_token;
}

type PeopleApiPerson = {
  names?: Array<{ displayName?: unknown; metadata?: { primary?: unknown } }>;
  emailAddresses?: Array<{ value?: unknown; metadata?: { primary?: unknown } }>;
  photos?: Array<{ url?: unknown; default?: unknown }>;
};

function primaryFirst<T extends { metadata?: { primary?: unknown } }>(items: T[] | undefined): T[] {
  return [...(items ?? [])].sort((a, b) => Number(b.metadata?.primary === true) - Number(a.metadata?.primary === true));
}

/** People API search results → name, email and photo, skipping anyone without an email. */
export function toDirectoryPeople(body: { people?: PeopleApiPerson[] }): DirectoryPerson[] {
  const people: DirectoryPerson[] = [];
  const seen = new Set<string>();
  for (const person of body.people ?? []) {
    const email = primaryFirst(person.emailAddresses).find((entry) => typeof entry.value === "string")?.value;
    if (typeof email !== "string" || seen.has(email.toLowerCase())) continue;
    seen.add(email.toLowerCase());
    const name = primaryFirst(person.names).find((entry) => typeof entry.displayName === "string")?.displayName;
    const photo = (person.photos ?? []).find((entry) => typeof entry.url === "string" && entry.default !== true)?.url;
    people.push({
      name: typeof name === "string" && name.trim() ? name.trim() : null,
      email: email.toLowerCase(),
      photoUrl: typeof photo === "string" ? photo : null
    });
  }
  return people;
}

/** Searches the school directory by name or email. Null when no account is connected. */
export async function searchGoogleDirectory(query: string): Promise<DirectoryPerson[] | null> {
  const token = await directoryAccessToken();
  if (!token) return null;
  const url = new URL("https://people.googleapis.com/v1/people:searchDirectoryPeople");
  url.search = new URLSearchParams({
    query,
    readMask: "names,emailAddresses,photos",
    sources: "DIRECTORY_SOURCE_TYPE_DOMAIN_PROFILE",
    pageSize: String(SEARCH_PAGE_SIZE)
  }).toString();
  const response = await googleFetch(url.toString(), { headers: { Authorization: `Bearer ${token}` } }, "Couldn't reach the school directory.");
  if (response.status === 401) {
    cachedToken = null;
    throw new GoogleDirectoryError("The school directory connection expired. Connect it again.");
  }
  if (response.status === 403) {
    throw new GoogleDirectoryError("Google won't share the school directory with this app (the People API may be off, or the district blocks it).");
  }
  if (!response.ok) throw new GoogleDirectoryError(`The school directory search failed (HTTP ${response.status}).`);
  return toDirectoryPeople((await response.json()) as { people?: PeopleApiPerson[] });
}
