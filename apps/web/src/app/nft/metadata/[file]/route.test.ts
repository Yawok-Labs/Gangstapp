import { afterEach, describe, expect, it, vi } from "vitest";

import { GET } from "./route";

const call = (file: string) =>
  GET(new Request(`https://gangstapp.example.app/nft/metadata/${file}`), {
    params: Promise.resolve({ file }),
  });

describe("GET /nft/metadata/[file]", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("serves HIP-412 metadata with absolute image URLs", async () => {
    const response = await call("the-don.json");
    expect(response.status).toBe(200);
    expect(response.headers.get("access-control-allow-origin")).toBe("*");
    const body = (await response.json()) as { name: string; image: string; format: string };
    expect(body.name).toBe("The Don #001");
    expect(body.format).toBe("HIP412@2.0.0");
    expect(body.image).toBe("https://gangstapp.example.app/art/agents/the-don.webp");
  });

  it("returns 404 for unknown characters or missing extension", async () => {
    expect((await call("nobody.json")).status).toBe(404);
    expect((await call("the-don")).status).toBe(404);
  });

  it("prefers the configured public origin over the request host", async () => {
    vi.stubEnv("PUBLIC_WEB_ORIGIN", "https://gangstapp.prod.example/");
    const body = (await (await call("the-broker.json")).json()) as { image: string };
    expect(body.image).toBe("https://gangstapp.prod.example/art/agents/the-broker.webp");
  });
});
