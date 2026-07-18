import { createServerFn } from "@tanstack/react-start";

type Scope = "list" | "detail" | "dash" | "analytics";

function baseFor(scope: Scope): string {
  const url =
    scope === "list"
      ? process.env.ARCHIVE_LIST_BASE
      : scope === "detail"
        ? process.env.ARCHIVE_DETAIL_BASE
        : scope === "analytics"
          ? process.env.ANALYTICS_BASE
          : process.env.ARCHIVE_DASH_BASE;
  if (!url) throw new Error(`Archive base URL for scope "${scope}" is not set`);
  return url;
}

export const archiveProxy = createServerFn({ method: "POST" })
  .inputValidator(
    (data: {
      scope: Scope;
      path: string;
      params?: Record<string, string | number | undefined>;
    }) => {
      if (
        !data ||
        (data.scope !== "list" &&
          data.scope !== "detail" &&
          data.scope !== "dash" &&
          data.scope !== "analytics")
      ) {
        throw new Error("Invalid scope");
      }
      if (typeof data.path !== "string" || data.path.length > 512) {
        throw new Error("Invalid path");
      }
      return data;
    },
  )
  .handler(async ({ data }) => {
    const { requireUnlockedSession } = await import("./gate.server");
    await requireUnlockedSession();
    const base = baseFor(data.scope);
    const cleanPath = data.path.startsWith("/") ? data.path : `/${data.path}`;
    const url = new URL(base + cleanPath);
    if (data.params) {
      for (const [k, v] of Object.entries(data.params)) {
        if (v !== undefined && v !== null && v !== "") {
          url.searchParams.set(k, String(v));
        }
      }
    }
    const res = await fetch(url.toString());
    const text = await res.text();
    if (!res.ok) {
      const err = new Error(`Upstream request failed (${res.status})`) as Error & {
        status?: number;
      };
      err.status = res.status;
      throw err;
    }
    // Return the raw body as a string; the client parses it. This avoids the
    // server-fn serializer rejecting `unknown` JSON shapes.
    return { body: text };
  });