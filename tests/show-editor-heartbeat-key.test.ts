import { describe, expect, it } from "vitest";
import { heartbeatSchema } from "@/src/server/show-editor-service";

const base = { version: "v0.2.36", busy: false, health: { ok: true, problems: [] } };
// Shaped like the editor's keys: base64 of 32 bytes (X25519 only) or of "IFPQ\x02" + 32 + 1184 bytes (with ML-KEM-768).
const x25519 = Buffer.alloc(32, 7).toString("base64");
const hybrid = Buffer.concat([Buffer.from("IFPQ\x02", "latin1"), Buffer.alloc(32 + 1184, 9)]).toString("base64");

describe("heartbeat publicKey", () => {
  it("accepts an X25519 key and a hybrid X25519 + ML-KEM-768 key", () => {
    expect(heartbeatSchema.parse({ ...base, publicKey: x25519 }).publicKey).toBe(x25519);
    expect(hybrid.length).toBeGreaterThan(1600);
    expect(heartbeatSchema.parse({ ...base, publicKey: hybrid }).publicKey).toBe(hybrid);
  });

  it("still refuses anything that isn't base64 or is far too long", () => {
    expect(() => heartbeatSchema.parse({ ...base, publicKey: "not base64!" })).toThrow();
    expect(() => heartbeatSchema.parse({ ...base, publicKey: "A".repeat(4000) })).toThrow();
  });
});
