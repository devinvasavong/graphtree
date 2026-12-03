// End-to-end check of hosted mode: a running app, local Supabase and its mail catcher.
import assert from "node:assert/strict";

const APP = process.env.APP_URL ?? "http://127.0.0.1:3000";
const MAIL = process.env.MAIL_URL ?? "http://127.0.0.1:55324";

function person(name) {
  const jar = new Map();
  const email = `${name}-${Date.now()}@example.test`;
  const call = async (path, method = "GET", body) => {
    const response = await fetch(APP + path, {
      method,
      headers: {
        ...(body && { "Content-Type": "application/json" }),
        cookie: [...jar].map(([k, v]) => `${k}=${v}`).join("; "),
      },
      body: body && JSON.stringify(body),
    });
    for (const cookie of response.headers.getSetCookie()) {
      const [pair] = cookie.split(";");
      const at = pair.indexOf("=");
      const value = pair.slice(at + 1);
      if (value) {
        assert.match(cookie, /HttpOnly/i, "session cookies must be HttpOnly");
        jar.set(pair.slice(0, at), value);
      } else jar.delete(pair.slice(0, at));
    }
    return { status: response.status, body: await response.json().catch(() => null) };
  };
  return { email, call };
}

async function codeFor(email) {
  for (let i = 0; i < 40; i++) {
    const found = await (await fetch(`${MAIL}/api/v1/search?query=${encodeURIComponent(`to:${email}`)}`)).json();
    if (found.messages?.length) {
      const message = await (await fetch(`${MAIL}/api/v1/message/${found.messages[0].ID}`)).json();
      return /\b\d{6}\b/.exec(message.Text || message.HTML)[0];
    }
    await new Promise((done) => setTimeout(done, 250));
  }
  throw new Error(`No email for ${email}`);
}

async function signIn(who) {
  assert.equal((await who.call("/api/auth", "POST", { email: who.email })).status, 200);
  const code = await codeFor(who.email);
  const wrong = code === "000000" ? "111111" : "000000";
  assert.equal((await who.call("/api/auth", "PUT", { email: who.email, code: wrong })).status, 401);
  assert.equal((await who.call("/api/auth", "PUT", { email: who.email, code })).status, 200);
}

const project = (text) => ({ text, positions: {}, details: {} });
const [a, b] = [person("a"), person("b")];

assert.equal((await a.call("/api/project")).status, 401, "signed out");
await signIn(a);
let got = await a.call("/api/project");
assert.deepEqual([got.status, got.body.data, got.body.revision], [200, null, 0]);
const aId = got.body.user.id;
assert.equal((await a.call("/api/project", "PUT", { data: project("A one"), revision: 0, owner: aId })).body.revision, 1);
assert.equal((await a.call("/api/project", "PUT", { data: project("A two"), revision: 1, owner: aId })).body.revision, 2);
assert.equal((await a.call("/api/project", "PUT", { data: project("stale"), revision: 1, owner: aId })).status, 409);

await signIn(b);
got = await b.call("/api/project");
assert.equal(got.body.data, null, "B starts empty");
const bId = got.body.user.id;
assert.equal((await b.call("/api/project", "PUT", { data: project("x"), revision: 2, owner: aId })).status, 401, "wrong owner");
assert.equal((await b.call("/api/project", "PUT", { data: project("B one"), revision: 0, owner: bId })).status, 200);
assert.equal((await a.call("/api/project")).body.data.text, "A two", "A is untouched");

assert.equal((await a.call("/api/auth", "DELETE")).status, 204);
assert.equal((await a.call("/api/project")).status, 401, "signed out again");
console.log("Hosted mode: all checks passed.");
