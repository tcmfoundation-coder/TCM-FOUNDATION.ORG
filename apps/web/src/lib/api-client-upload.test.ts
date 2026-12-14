import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Coverage for the multipart transport in api-client.ts (`apiClient.upload`).
 *
 * Uploads used to ride on `fetch`, which reports nothing while the bytes are
 * leaving the machine and cannot replay a consumed body after a 401. Both of
 * those are user-visible failures here: a 15MB document looked like a hung tab,
 * and an upload started after the 15-minute access token lapsed bounced the
 * administrator back to sign-in instead of refreshing and finishing.
 *
 * Node has no XMLHttpRequest, so one is faked rather than pulling a DOM stack
 * into a node-environment suite. The shape the implementation is allowed to
 * depend on is deliberately narrow: open/send/abort, withCredentials, timeout,
 * upload.onprogress, and the four completion handlers.
 */
type ProgressEvent = { lengthComputable: boolean; loaded: number; total: number };

class FakeXHR {
  static sent: FakeXHR[] = [];
  withCredentials = false;
  timeout = 0;
  status = 0;
  responseText = "";
  aborted = 0;
  opened: { method: string; url: string } | null = null;
  headers: [string, string][] = [];
  body: unknown = null;
  upload: { onprogress: ((event: ProgressEvent) => void) | null } = { onprogress: null };
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;
  ontimeout: (() => void) | null = null;
  onabort: (() => void) | null = null;

  open(method: string, url: string): void {
    this.opened = { method, url };
  }
  setRequestHeader(key: string, value: string): void {
    this.headers.push([key, value]);
  }
  send(body?: unknown): void {
    this.body = body;
    // The implementation attaches its handlers before calling send, so recording
    // the instance here is the earliest point a test can drive it to completion.
    FakeXHR.sent.push(this);
  }
  abort(): void {
    this.aborted += 1;
    this.onabort?.();
  }
  respond(status: number, responseText: string): void {
    this.status = status;
    this.responseText = responseText;
    this.onload?.();
  }
  fail(event: "onerror" | "ontimeout"): void {
    this[event]?.();
  }
  progress(event: ProgressEvent): void {
    this.upload.onprogress?.(event);
  }
}

let refreshStatus = 200;
let refreshCalls = 0;

async function loadClient() {
  vi.resetModules();
  FakeXHR.sent = [];
  refreshCalls = 0;
  vi.stubGlobal("window", { location: { protocol: "https:", pathname: "/admin/media", assign: vi.fn() } });
  vi.stubGlobal("XMLHttpRequest", FakeXHR);
  vi.stubGlobal("FormData", class {
    entries: [string, unknown][] = [];
    append(key: string, value: unknown) {
      this.entries.push([key, value]);
    }
  });
  vi.stubGlobal(
    "fetch",
    vi.fn(() => {
      refreshCalls += 1;
      return Promise.resolve({ ok: refreshStatus >= 200 && refreshStatus < 300, status: refreshStatus } as Response);
    }),
  );
  return import("./api-client");
}

const form = () => new FormData();

beforeEach(() => {
  refreshStatus = 200;
});
afterEach(() => {
  vi.unstubAllGlobals();
});

describe("apiClient.upload", () => {
  it("posts the form to the proxied path with credentials and no hand-set content type", async () => {
    const { apiClient } = await loadClient();
    const body = form();
    const promise = apiClient.upload<{ id: string }>("/media/upload", body);
    const xhr = FakeXHR.sent[0];

    xhr.respond(200, JSON.stringify({ id: "m1" }));
    await expect(promise).resolves.toEqual({ id: "m1" });

    expect(xhr.opened).toEqual({ method: "POST", url: "/api-proxy/media/upload" });
    expect(xhr.withCredentials).toBe(true);
    expect(xhr.timeout).toBe(120_000);
    // A manually set Content-Type would drop the multipart boundary and multer
    // would then see no file at all.
    expect(xhr.headers).toEqual([]);
    expect(xhr.body).toBe(body);
  });

  it("reports progress, including an indeterminate tick when the total is unknown", async () => {
    const { apiClient } = await loadClient();
    const seen: (number | null)[] = [];
    const promise = apiClient.upload("/users/me/avatar", form(), {
      onProgress: (fraction) => seen.push(fraction),
    });
    const xhr = FakeXHR.sent[0];

    xhr.progress({ lengthComputable: true, loaded: 50, total: 200 });
    xhr.progress({ lengthComputable: false, loaded: 500_000, total: 0 });
    xhr.respond(200, "{}");
    await promise;

    expect(seen).toEqual([0.25, null]);
  });

  it("surfaces the API's own rejection instead of a generic failure", async () => {
    const { apiClient } = await loadClient();
    const promise = apiClient.upload("/users/me/avatar", form());
    FakeXHR.sent[0].respond(400, JSON.stringify({ message: "A profile picture must be an image" }));

    const error = await promise.catch((err: unknown) => err);
    expect(error).toMatchObject({ name: "ApiError", status: 400 });
    expect((error as Error).message).toBe("A profile picture must be an image");
  });

  it("joins validation messages when the API reports one per field", async () => {
    const { apiClient } = await loadClient();
    const promise = apiClient.upload("/media/upload", form());
    FakeXHR.sent[0].respond(400, JSON.stringify({ message: ["alt text is required", "file is required"] }));

    const error = await promise.catch((err: unknown) => err);
    expect((error as Error).message).toBe("alt text is required file is required");
  });

  it("refreshes the session and replays the same body after a 401", async () => {
    const { apiClient } = await loadClient();
    const body = form();
    const promise = apiClient.upload<{ id: string }>("/media/upload", body);
    const first = FakeXHR.sent[0];

    first.respond(401, JSON.stringify({ message: "Unauthorized" }));
    await vi.waitFor(() => expect(FakeXHR.sent.length).toBe(2));
    const second = FakeXHR.sent[1];
    second.respond(200, JSON.stringify({ id: "m2" }));

    await expect(promise).resolves.toEqual({ id: "m2" });
    expect(refreshCalls).toBe(1);
    // The whole reason uploads moved off fetch: the parts are still there to send.
    expect(second.body).toBe(body);
  });

  it("gives up on the upload when the session cannot be renewed", async () => {
    refreshStatus = 401;
    const { apiClient } = await loadClient();
    const promise = apiClient.upload("/media/upload", form());
    FakeXHR.sent[0].respond(401, JSON.stringify({ message: "Unauthorized" }));

    const error = await promise.catch((err: unknown) => err);
    expect(error).toMatchObject({ status: 401 });
    expect(FakeXHR.sent.length).toBe(1);
  });

  it("says a timed out upload timed out rather than that the server rejected it", async () => {
    const { apiClient } = await loadClient();
    const promise = apiClient.upload("/media/upload", form());
    FakeXHR.sent[0].fail("ontimeout");

    const error = await promise.catch((err: unknown) => err);
    expect((error as Error).message).toMatch(/timed out/i);
    expect(error).toMatchObject({ status: 0 });
  });

  it("aborts an in-flight upload when the caller's signal fires", async () => {
    const { apiClient } = await loadClient();
    const controller = new AbortController();
    const promise = apiClient.upload("/media/upload", form(), { signal: controller.signal });
    const xhr = FakeXHR.sent[0];

    controller.abort();
    const error = await promise.catch((err: unknown) => err);

    expect(xhr.aborted).toBe(1);
    expect((error as Error).message).toMatch(/cancelled/i);
  });

  it("does not start a transfer whose signal is already aborted", async () => {
    const { apiClient } = await loadClient();
    const controller = new AbortController();
    controller.abort();
    const promise = apiClient.upload("/media/upload", form(), { signal: controller.signal });

    const error = await promise.catch((err: unknown) => err);
    expect((error as Error).message).toMatch(/cancelled/i);
    expect(FakeXHR.sent.length).toBe(0);
  });
});
