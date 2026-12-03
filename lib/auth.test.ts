import assert from "node:assert/strict";
import { test } from "node:test";
import { authorized } from "./auth.ts";

const basic = (value: string) => `Basic ${Buffer.from(value).toString("base64")}`;

test("everything is allowed when no password is set", () => {
  assert.equal(authorized(null, undefined), true);
  assert.equal(authorized(null, ""), true);
});

test("a password must match exactly; the user name is ignored", () => {
  assert.equal(authorized(basic("me:s3cret:with:colons"), "s3cret:with:colons"), true);
  assert.equal(authorized(basic(":pässword"), "pässword"), true);
  for (const header of [null, "Bearer x", "Basic", basic("me:wrong"), basic("s3cret"), basic("me:s3cret ")])
    assert.equal(authorized(header, "s3cret"), false, String(header));
});
