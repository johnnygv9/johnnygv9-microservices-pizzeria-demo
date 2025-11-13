// Resolve a usable `fetch` implementation at runtime.
// - Use global fetch if available (Node 18+ / browsers)
// - Try CommonJS `require('node-fetch')` (works for node-fetch v2)
// - Fallback to `undici.fetch` if undici is installed
// - If none available, we'll dynamic-import `node-fetch` inside the request
let fetch;

if (typeof globalThis.fetch === "function") {
  fetch = globalThis.fetch;
} else {
  try {
    // Try node-fetch via require (node-fetch v2)
    const nf = require("node-fetch");
    fetch = nf && nf.default ? nf.default : nf;
  } catch (e) {
    try {
      // Try undici (provides fetch)
      const undici = require("undici");
      fetch = undici.fetch;
    } catch (e2) {
      // Leave fetch undefined; we'll attempt a dynamic import inside sendRequest
      fetch = undefined;
    }
  }
}

const numClients = 10000;

async function sendRequest(clientId) {
  // If fetch wasn't resolved earlier, try dynamic import of node-fetch (v3 ESM)
  if (typeof fetch !== "function") {
    try {
      const mod = await import("node-fetch");
      fetch = mod && mod.default ? mod.default : mod;
    } catch (err) {
      // dynamic import may fail on very old Node versions.
      // Throw a clear error so the user can install a compatible package or upgrade Node.
      throw new Error(
        "No fetch implementation available. Install node-fetch (v2) or undici, or run on Node 18+ which includes global fetch. Original error: " +
          err.message
      );
    }
  }

  const res = await fetch("http://localhost:3000/api/menu", {
    method: "GET",
    // headers: { "Content-Type": "application/json" },
    // body: JSON.stringify({ message: `Hello from client ${clientId}` })
  });
  
    
  if (!res.ok) {
    console.error(`Client ${clientId} received HTTP error! status: ${res.status}`);
  }
  
  const data = await res.json();
  // console.log(`Client ${clientId}:`, data);

}

async function runLoadTest() {
  const promises = [];
  for (let i = 0; i < numClients; i++) {
    promises.push(sendRequest(i));
  }
  await Promise.all(promises);
}

runLoadTest();
