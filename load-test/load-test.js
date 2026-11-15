// ---------------------------------------------------------------------------
// Root Cause Engine - load test (no packages needed: plain Node.js).
//
// Simulates many people using the app at the same moment and measures how
// fast it answers and when it starts failing. Each "user" sends a request,
// waits for the answer, and immediately sends the next one, for a fixed time.
//
//   node load-test/load-test.js                      (all scenarios, default levels)
//   node load-test/load-test.js --levels 100,500     (choose the numbers of users)
//   node load-test/load-test.js --seconds 20         (how long each level runs)
//   node load-test/load-test.js --base http://localhost:8080
//
// Run it against your OWN app only. It signs in to the read-only demo account
// for the signed-in pages, so it never changes any data.
// ---------------------------------------------------------------------------

const http = require("http");
const https = require("https");

const args = process.argv.slice(2);
function arg(name, fallback) {
  const i = args.indexOf("--" + name);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
}
const BASE = new URL(arg("base", "http://localhost:8080"));
const LEVELS = arg("levels", "100,250,500,1000,2000").split(",").map(Number);
const SECONDS = Number(arg("seconds", "15"));
const lib = BASE.protocol === "https:" ? https : http;

function request(agent, method, path, headers = {}, body = null) {
  return new Promise((resolve) => {
    const start = process.hrtime.bigint();
    const req = lib.request(
      { hostname: BASE.hostname, port: BASE.port, path, method, agent, headers, timeout: 30000 },
      (res) => {
        res.resume();
        res.on("end", () => resolve({ status: res.statusCode, ms: Number(process.hrtime.bigint() - start) / 1e6, headers: res.headers }));
      },
    );
    req.on("timeout", () => req.destroy(new Error("timeout")));
    req.on("error", (e) => resolve({ status: 0, ms: Number(process.hrtime.bigint() - start) / 1e6, error: e.code || e.message }));
    if (body) req.write(body);
    req.end();
  });
}

function percentile(sorted, p) {
  if (sorted.length === 0) return 0;
  return sorted[Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))];
}

async function runLevel(name, users, makeRequest) {
  const agent = new lib.Agent({ keepAlive: true, maxSockets: users });
  const times = [];
  const errors = {};
  let ok = 0;
  const stopAt = Date.now() + SECONDS * 1000;
  async function oneUser() {
    while (Date.now() < stopAt) {
      const r = await makeRequest(agent);
      times.push(r.ms);
      if (r.status >= 200 && r.status < 400) ok++;
      else {
        const key = r.status === 0 ? r.error : "HTTP " + r.status;
        errors[key] = (errors[key] || 0) + 1;
      }
    }
  }
  const started = Date.now();
  await Promise.all(Array.from({ length: users }, oneUser));
  const elapsed = (Date.now() - started) / 1000;
  agent.destroy();
  times.sort((a, b) => a - b);
  const total = times.length;
  const failed = total - ok;
  return {
    scenario: name,
    users,
    requests: total,
    perSecond: Math.round(total / elapsed),
    p50: Math.round(percentile(times, 50)),
    p95: Math.round(percentile(times, 95)),
    p99: Math.round(percentile(times, 99)),
    errorRate: total ? ((failed / total) * 100).toFixed(2) + "%" : "-",
    errors: Object.entries(errors).map(([k, v]) => `${k} x${v}`).join(", ") || "none",
  };
}

async function main() {
  console.log(`Load test against ${BASE.origin}: ${SECONDS}s per level, levels ${LEVELS.join(", ")} users\n`);

  // Sign in to the read-only demo account (session cookie) for the signed-in pages.
  const demo = await request(undefined, "POST", "/api/auth/demo");
  const setCookie = [].concat(demo.headers ? demo.headers["set-cookie"] || [] : []);
  const cookie = (setCookie.find((c) => c.startsWith("rce_session=")) || "").split(";")[0];
  if (!cookie) {
    console.log("Could not sign in to the demo account (is the app running?). Only public pages will be tested.");
  }

  const scenarios = [
    ["Public: pricing plans (GET /api/plans)", (a) => request(a, "GET", "/api/plans")],
    ...(cookie
      ? [
          ["Signed in: services list (GET /api/services)", (a) => request(a, "GET", "/api/services", { Cookie: cookie })],
          ["Signed in: incidents (GET /api/incidents)", (a) => request(a, "GET", "/api/incidents", { Cookie: cookie })],
        ]
      : []),
  ];

  const results = [];
  for (const [name, make] of scenarios) {
    for (const users of LEVELS) {
      const r = await runLevel(name, users, make);
      results.push(r);
      console.log(
        `${name.padEnd(48)} ${String(users).padStart(5)} users | ${String(r.perSecond).padStart(6)} req/s | ` +
          `p50 ${String(r.p50).padStart(5)} ms  p95 ${String(r.p95).padStart(5)} ms  p99 ${String(r.p99).padStart(5)} ms | ` +
          `errors ${r.errorRate} (${r.errors})`,
      );
      await new Promise((res) => setTimeout(res, 3000)); // let the server settle between levels
    }
    console.log("");
  }

  // Login is slow on purpose (BCrypt), so it gets its own, smaller test.
  console.log("Login (POST /api/auth/login, wrong password, BCrypt cost 12): see LOAD-TEST.md for why this is slow on purpose");
  const loginBody = JSON.stringify({ email: "load-test-nobody@example.invalid", password: "not-the-password-1" });
  for (const users of [10, 50]) {
    const r = await runLevel("Login", users, (a) =>
      request(a, "POST", "/api/auth/login", { "Content-Type": "application/json", "Content-Length": Buffer.byteLength(loginBody) }, loginBody));
    console.log(`Login${" ".repeat(43)} ${String(users).padStart(5)} users | ${String(r.perSecond).padStart(6)} req/s | ` +
      `p50 ${String(r.p50).padStart(5)} ms  p95 ${String(r.p95).padStart(5)} ms | answers: ${r.errors}`);
    results.push(r);
  }

  console.log("\nJSON:\n" + JSON.stringify(results));
}

main();
