import { beforeEach, describe, expect, it } from "vitest";
import { rememberReturnTo, takeReturnTo } from "./return-to";

beforeEach(() => sessionStorage.clear());

describe("return-to", () => {
  it("returns a remembered dashboard path once", () => {
    rememberReturnTo("/app/invite/abc");
    expect(takeReturnTo()).toBe("/app/invite/abc");
    expect(takeReturnTo()).toBe("/app");
  });

  it.each(["https://evil.example/app/", "//evil.example/app/", "/app\\..\\x", "/login", "/apparent"])(
    "never sends anyone to %s",
    (path) => {
      rememberReturnTo(path);
      sessionStorage.setItem("vemirix.return_to", path);
      expect(takeReturnTo()).toBe("/app");
    },
  );
});
