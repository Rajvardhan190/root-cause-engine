// ---------------------------------------------------------------------------
// Root-Cause Engine agent (Linux, macOS, Windows): reports this machine's CPU,
// memory and disk use every 30 seconds. It only SENDS three percentages; it
// reads no files, opens no ports and runs nothing it is told to.
//
// Downloaded from the Metrics page, your key and server are already filled
// in below: just run   node rce-agent.js
// Otherwise:           node rce-agent.js <API_KEY> [SERVER_URL]
//   (or set RCE_API_KEY and RCE_URL as environment variables)
//
// Needs Node.js 18.15 or newer. No packages to install.
// ---------------------------------------------------------------------------

const os = require("os");
const fs = require("fs");

// Filled in by the download button on the Metrics page.
const BUILT_IN_KEY = "";
const BUILT_IN_URL = "";

const key = process.argv[2] || process.env.RCE_API_KEY || BUILT_IN_KEY;
const base = (process.argv[3] || process.env.RCE_URL || BUILT_IN_URL || "http://localhost:8080").replace(/\/$/, "");
const EVERY_MS = 30000;

if (!key) {
  console.error("Usage: node rce-agent.js <API_KEY> [SERVER_URL]");
  process.exit(1);
}

function cpuTimes() {
  let idle = 0, total = 0;
  for (const c of os.cpus()) {
    for (const t of Object.values(c.times)) total += t;
    idle += c.times.idle;
  }
  return { idle, total };
}

let last = cpuTimes();

function cpuPercent() {
  const now = cpuTimes();
  const total = now.total - last.total;
  const idle = now.idle - last.idle;
  last = now;
  return total > 0 ? (1 - idle / total) * 100 : 0;
}

function memoryPercent() {
  return (1 - os.freemem() / os.totalmem()) * 100;
}

function diskPercent() {
  try {
    const s = fs.statfsSync(process.platform === "win32" ? process.cwd().slice(0, 3) : "/");
    return s.blocks > 0 ? (1 - s.bavail / s.blocks) * 100 : null;
  } catch {
    return null;
  }
}

async function report() {
  const body = {
    cpuPercent: Math.round(cpuPercent() * 10) / 10,
    memoryPercent: Math.round(memoryPercent() * 10) / 10,
    diskPercent: (() => { const d = diskPercent(); return d == null ? null : Math.round(d * 10) / 10; })(),
  };
  try {
    const res = await fetch(base + "/api/ingest", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Api-Key": key },
      body: JSON.stringify(body),
    });
    console.log(new Date().toLocaleTimeString(), res.status, JSON.stringify(body));
  } catch (e) {
    console.log(new Date().toLocaleTimeString(), "could not reach", base);
  }
}

console.log("Reporting to", base, "every", EVERY_MS / 1000, "seconds. Ctrl+C to stop.");
// CPU use is measured between two readings, so the first report waits 2 seconds
// (sending straight away would always show 0%).
setTimeout(() => {
  report();
  setInterval(report, EVERY_MS);
}, 2000);
