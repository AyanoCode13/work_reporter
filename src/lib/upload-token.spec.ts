import { describe, expect, it } from "vitest";
import { readUploadToken, signUploadToken } from "./upload-token";

describe("upload token", () => {
  it("round-trips an error id and rejects a tampered or expired token", () => {
    const now = Date.parse("2026-12-16T12:00:00Z");
    const token = signUploadToken("err_1", "secret", now);
    expect(readUploadToken(token, "secret", now + 60_000)?.errorId).toBe("err_1");
    expect(readUploadToken(token, "other", now)).toBeNull();
    expect(readUploadToken(`${token}x`, "secret", now)).toBeNull();
    expect(readUploadToken(token, "secret", now + 16 * 60 * 1000)).toBeNull();
  });
});
