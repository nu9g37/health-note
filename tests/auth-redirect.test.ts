import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { getSafeRedirectPath, parseLoopbackOrigin } from "@/lib/auth/redirect";

describe("getSafeRedirectPath", () => {
  it("allows safe internal relative paths with query and hash", () => {
    assert.equal(getSafeRedirectPath("/dashboard"), "/dashboard");
    assert.equal(
      getSafeRedirectPath("/history?status=high&page=2#top"),
      "/history?status=high&page=2#top",
    );
  });

  it("rejects empty, external, protocol-relative, and backslash paths", () => {
    assert.equal(getSafeRedirectPath(null), null);
    assert.equal(getSafeRedirectPath(""), null);
    assert.equal(getSafeRedirectPath("dashboard"), null);
    assert.equal(getSafeRedirectPath("https://evil.example/dashboard"), null);
    assert.equal(getSafeRedirectPath("//evil.example/dashboard"), null);
    assert.equal(getSafeRedirectPath("/\\evil.example"), null);
  });
});

describe("parseLoopbackOrigin", () => {
  it("parses valid loopback hosts and respects protocol hint", () => {
    assert.equal(parseLoopbackOrigin("localhost:3000"), "http://localhost:3000");
    assert.equal(
      parseLoopbackOrigin("localhost:3000", "https, http"),
      "https://localhost:3000",
    );
    assert.equal(
      parseLoopbackOrigin("127.0.0.1:8080", "http"),
      "http://127.0.0.1:8080",
    );
    assert.equal(
      parseLoopbackOrigin("[::1]:3000", "http"),
      "http://[::1]:3000",
    );
  });

  it("rejects non-loopback hosts, userinfo, and malformed headers", () => {
    assert.equal(parseLoopbackOrigin(null), null);
    assert.equal(parseLoopbackOrigin(""), null);
    assert.equal(parseLoopbackOrigin("example.com"), null);
    assert.equal(parseLoopbackOrigin("localhost.evil.com"), null);
    assert.equal(parseLoopbackOrigin("user@localhost:3000"), null);
    assert.equal(parseLoopbackOrigin("localhost:3000/path"), null);
    assert.equal(parseLoopbackOrigin("localhost:3000?x=1"), null);
    assert.equal(parseLoopbackOrigin("localhost:3000,evil.com"), null);
  });
});
