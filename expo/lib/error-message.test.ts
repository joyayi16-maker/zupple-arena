import { describe, expect, test } from "bun:test";

import { describeError } from "./error-message";

describe("error messages", () => {
  test("recognises connection problems and timeouts", () => {
    expect(describeError(new TypeError("Network request failed")).kind).toBe("network");
    expect(describeError({ name: "AbortError", message: "Aborted" }).kind).toBe("network");
  });

  test("separates cancel, rate limit, disabled provider and unknown errors", () => {
    expect(describeError(new Error("access_denied")).kind).toBe("cancelled");
    expect(describeError({ status: 429, message: "x" }).kind).toBe("rate");
    expect(describeError({ message: "Anonymous sign-ins are disabled" }).kind).toBe("disabled");
    expect(describeError(new Error("boom")).kind).toBe("other");
  });
});
