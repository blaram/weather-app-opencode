import { spyOn } from "bun:test";

export type FetchHandler = (url: URL) => Response | Promise<Response>;

export function mockFetch(handler: FetchHandler) {
  return spyOn(globalThis, "fetch").mockImplementation(((
    input: string | URL | Request,
    _init?: RequestInit,
  ) => {
    const url =
      typeof input === "string"
        ? new URL(input)
        : input instanceof URL
          ? input
          : new URL(input.url);

    return Promise.resolve(handler(url));
  }) as typeof fetch);
}

export type FetchSpy = ReturnType<typeof mockFetch>;

export function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json" },
  });
}

export function textResponse(text: string, status = 200): Response {
  return new Response(text, {
    status,
    headers: { "content-type": "application/json" },
  });
}
