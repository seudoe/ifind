import assert from "node:assert/strict";
import test from "node:test";
import { signToken, verifyToken } from "../lib/auth";
import { signEmpToken, verifyEmpToken } from "../lib/employerAuth";

process.env.JWT_SECRET ||= "test-student-secret-0123456789abcdef0123456789";
process.env.EMP_JWT_SECRET ||= "test-employer-secret-0123456789abcdef012345";

// /api/auth/token re-signs the session it decoded from the caller's token
test("a decoded student session can be signed again, with a fresh expiry and version", () => {
  const first = verifyToken(signToken({ userId: "u1", email: "a@example.com", username: "a", role: "student" }, 1))!;
  const again = verifyToken(signToken({ ...first, exp: 4_000_000_000 } as typeof first, 2)) as unknown as { userId: string; tv: number; exp: number };
  assert.equal(again.userId, "u1");
  assert.equal(again.tv, 2);
  assert.ok(again.exp < 4_000_000_000);
});

test("a decoded employer session can be signed again", () => {
  const session = { employerId: "e1", email: "e@example.com", name: "E", role: "employer" } as Parameters<typeof signEmpToken>[0];
  const first = verifyEmpToken(signEmpToken(session, 0))!;
  assert.equal(verifyEmpToken(signEmpToken(first, 0))?.employerId, "e1");
});
