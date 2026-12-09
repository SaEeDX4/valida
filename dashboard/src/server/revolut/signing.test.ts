import { describe, expect, it } from "vitest";
import { buildSignatureMessage, signRequest } from "./signing";

/**
 * Revolut's OFFICIAL published demo vectors (API Console guide,
 * "Make a request" — demo private key + fixed timestamp 1783616701644).
 * If Revolut changes the scheme, these break loudly — by design.
 */
const DEMO_PRIVATE_KEY = [
  "-----BEGIN PRIVATE KEY-----",
  "MC4CAQAwBQYDK2VwBCIEIJlVQCVDhqI3k4Z4DXDydAu7Mtzgu+EWRClctYhXn/MK",
  "-----END PRIVATE KEY-----",
].join("\n");
const TS = "1783616701644";

describe("Revolut Ed25519 request signing (official demo vectors)", () => {
  it("signs a plain GET exactly as Revolut documents", () => {
    const sig = signRequest(DEMO_PRIVATE_KEY, TS, "GET", "/api/1.0/team-members", "", "");
    expect(sig).toBe("XVZerlAdz6IyfC5jidsDqJf4AO8g1dx5BwFMUwO4DmoJqXrj/Q5VPOk3pf4cJl9B9cGgBNAzao9bsv/O2ADuDg==");
  });

  it("includes the query string in the signed message", () => {
    const sig = signRequest(DEMO_PRIVATE_KEY, TS, "GET", "/api/1.0/team-members", "limit=10", "");
    expect(sig).toBe("kj57qIVzIH12gfaxkxUzFOMbD/KnASmPpRx49AJdUcS+Uhpp9Iowd1fGd3kJ/iFTgADiITLUnZ1udtf7Z0LFAw==");
  });

  it("signs a POST with the minified JSON body", () => {
    const sig = signRequest(DEMO_PRIVATE_KEY, TS, "POST", "/api/1.0/accounting-categories", "", "{\"code\":\"123\",\"name\":\"Office supplies\"}");
    expect(sig).toBe("WVTwvOLip4oPPCPwyzJb/bIxAkTQoIGcPfEyDSiIj4qLYzS30kKC9du6vdV6KemGQJJ/IKFt9c/q1S1stvWvAg==");
  });

  it("builds the message as timestamp + METHOD + path + query + body, no separators", () => {
    // Revolut's scheme signs the raw query string with NO "?" separator.
    expect(buildSignatureMessage(TS, "GET", "/api/1.0/team-members", "limit=10", "")).toBe(
      "1783616701644GET/api/1.0/team-memberslimit=10",
    );
    expect(buildSignatureMessage(TS, "GET", "/api/1.0/team-members", "", "")).toBe("1783616701644GET/api/1.0/team-members");
  });
});
