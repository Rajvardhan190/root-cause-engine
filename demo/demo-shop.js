// ---------------------------------------------------------------------------
// Demo Shop: a tiny pretend website, backend and database that you can break
// on purpose, so you can watch Root-Cause Engine find the cause.
//
//   website   http://localhost:9001   needs the backend
//   backend   http://localhost:9002   needs the database  (health page: /health)
//   database  localhost:9003          (a plain port, like a real database)
//   control   http://localhost:9000   buttons to stop and start each part
//
// The dependencies are REAL: the backend's health page checks the database
// port, and the website checks the backend. Stop the database and the backend
// really starts failing, then the website, just like a real outage.
//
// Run it with:  node demo/demo-shop.js     (or double-click START-DEMO.bat)
// No packages to install. Press Ctrl+C to stop everything.
// ---------------------------------------------------------------------------

const http = require("http");
const net = require("net");

const PORTS = { control: 9000, website: 9001, backend: 9002, database: 9003 };
// Only this computer can reach the shop: its buttons have no login, so nobody else on the same
// Wi-Fi should be able to open them.
const HOST = "127.0.0.1";

// Whether each part is switched ON. The backend and website can also fail
// because of something they depend on, which is shown on the control page.
const on = { website: true, backend: true, database: true };

// ---- database: a plain TCP port that accepts a connection and closes it ----
let dbServer = null;
const dbSockets = new Set();

function startDatabase() {
  if (dbServer) return;
  dbServer = net.createServer((socket) => {
    dbSockets.add(socket);
    socket.on("close", () => dbSockets.delete(socket));
    socket.on("error", () => {});
    socket.end();
  });
  dbServer.on("error", (err) => console.error("database error:", err.message));
  dbServer.listen(PORTS.database, HOST);
}

function stopDatabase() {
  if (!dbServer) return;
  dbServer.close();
  for (const s of dbSockets) s.destroy();
  dbSockets.clear();
  dbServer = null;
}

function databaseReachable(callback) {
  const socket = net.connect({ host: "127.0.0.1", port: PORTS.database });
  const timer = setTimeout(() => {
    socket.destroy();
    callback(false);
  }, 1000);
  socket.on("connect", () => {
    clearTimeout(timer);
    socket.destroy();
    callback(true);
  });
  socket.on("error", () => {
    clearTimeout(timer);
    callback(false);
  });
}

// ---- backend: healthy only if it is on AND it can reach the database ----
function backendStatus(callback) {
  if (!on.backend) return callback(503, "backend is switched off");
  databaseReachable((ok) => (ok ? callback(200, "ok") : callback(503, "cannot reach the database")));
}

const backend = http.createServer((req, res) => {
  backendStatus((code, message) => {
    res.writeHead(code, { "Content-Type": "text/plain" });
    res.end(code === 200 ? "ok" : message);
  });
});

// ---- website: healthy only if it is on AND the backend answers ----
function websiteStatus(callback) {
  if (!on.website) return callback(503, "website is switched off");
  const request = http.get({ host: "127.0.0.1", port: PORTS.backend, path: "/health", timeout: 1500 }, (r) => {
    r.resume();
    callback(r.statusCode === 200 ? 200 : 502, r.statusCode === 200 ? "ok" : "the backend is failing");
  });
  request.on("timeout", () => request.destroy());
  request.on("error", () => callback(502, "the backend is not answering"));
}

const website = http.createServer((req, res) => {
  websiteStatus((code, message) => {
    res.writeHead(code, { "Content-Type": "text/html; charset=utf-8" });
    res.end(
      code === 200
        ? "<h1>Demo Shop</h1><p>Welcome! Everything is working.</p>"
        : `<h1>Demo Shop is having a problem</h1><p>${message}</p>`,
    );
  });
});

// ---- control page ----
function controlPage(callback) {
  databaseReachable((dbOk) => {
    backendStatus((backendCode) => {
      websiteStatus((websiteCode) => {
        const row = (key, title, healthy, note) => `
          <tr>
            <td><strong>${title}</strong><br><small>${note}</small></td>
            <td class="${healthy ? "ok" : "bad"}">${healthy ? "Working" : "Down"}</td>
            <td>
              <a href="/set?name=${key}&on=${on[key] ? 0 : 1}">${on[key] ? "Stop it" : "Start it"}</a>
            </td>
          </tr>`;
        callback(`<!doctype html>
<html><head><meta charset="utf-8"><meta http-equiv="refresh" content="3">
<title>Demo Shop controls</title>
<style>
  body { font: 18px system-ui, sans-serif; background:#0b0f14; color:#e6edf3; max-width: 760px; margin: 40px auto; padding: 0 20px; }
  h1 { font-size: 28px; } table { width:100%; border-collapse: collapse; }
  td { padding: 14px 10px; border-bottom: 1px solid #263140; vertical-align: top; }
  small { color:#8b98a8; } .ok { color:#3fb950; font-weight:600; } .bad { color:#f85149; font-weight:600; }
  a { color:#58d6ff; } code { background:#18212c; padding:2px 6px; border-radius:4px; }
</style></head><body>
<h1>Demo Shop: break it on purpose</h1>
<p>Stop a part and watch the others react. The website needs the backend, and the backend needs the database.</p>
<table>
${row("website", "Website", websiteCode === 200, "http://localhost:9001 (needs the backend)")}
${row("backend", "Backend", backendCode === 200, "http://localhost:9002/health (needs the database)")}
${row("database", "Database", dbOk, "port 9003")}
</table>
<p><small>This page refreshes by itself every 3 seconds.</small></p>
<p><strong>Try this:</strong> click <em>Stop it</em> on the Database. Within a minute the backend and the website fail too.
Then open Root-Cause Engine, go to Incidents, and open the newest incident to see the analysis name the database.</p>
</body></html>`);
      });
    });
  });
}

const control = http.createServer((req, res) => {
  const url = new URL(req.url, "http://localhost");
  if (url.pathname === "/set") {
    const name = url.searchParams.get("name");
    if (name in on) {
      on[name] = url.searchParams.get("on") === "1";
      if (name === "database") (on.database ? startDatabase : stopDatabase)();
      console.log(`${new Date().toLocaleTimeString()}  ${name} ${on[name] ? "started" : "STOPPED"}`);
    }
    res.writeHead(302, { Location: "/" });
    return res.end();
  }
  controlPage((html) => {
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    res.end(html);
  });
});

// ---- start everything ----
startDatabase();
for (const [name, server] of [["website", website], ["backend", backend], ["control", control]]) {
  server.on("error", (err) => {
    console.error(`Could not start the ${name} on port ${PORTS[name]}: ${err.message}`);
    console.error("Is the demo already running in another window?");
    process.exit(1);
  });
  server.listen(PORTS[name], HOST);
}

console.log("");
console.log("Demo Shop is running.");
console.log("  Control page : http://localhost:9000   (open this and click the buttons)");
console.log("  Website      : http://localhost:9001");
console.log("  Backend      : http://localhost:9002/health");
console.log("  Database     : localhost port 9003");
console.log("");
console.log("Press Ctrl+C to stop everything.");
