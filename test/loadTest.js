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

const numClients = 500; // Number of concurrent clients to simulate

async function queryChatbot(clientId) {
      const res = await fetch("http://localhost:3000/api/chatbot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: `Hello from client ${clientId}`, sessionID: `session-${clientId}` })
        });
      return res;
}  

async function queryMenu() {
      const res = await fetch("http://localhost:3000/api/menu", {
        method: "GET",
      });
      return res;
}

async function sendRequest(clientId) {
  try {
    // If fetch wasn't resolved earlier, try dynamic import of node-fetch (v3 ESM)
    if (typeof fetch !== "function") {
      try {
        const mod = await import("node-fetch");
        fetch = mod && mod.default ? mod.default : mod;
      } catch (err) {
        throw new Error(
          "No fetch implementation available. Install node-fetch (v2) or undici, or run on Node 18+ which includes global fetch. Original error: " +
            err.message
        );
      }
    }

    const res = await queryChatbot(clientId);
    // const res = await queryMenu();
    
    
    

    const result = { clientId, status: res.status, ok: res.ok };

    // try to parse JSON, fall back to text if JSON parsing fails
    try {
      result.body = await res.json();
    } catch (parseErr) {
      try {
        result.body = await res.text();
      } catch (_) {
        result.body = undefined;
      }
    }

    if (!res.ok) {
      console.error(`Client ${clientId} received HTTP error! status: ${res.status}`);
    }

    return result;
  } catch (err) {
    // Log the error but resolve so Promise.all doesn't reject
    console.error(`Client ${clientId} request failed:`, err.message || err);
    return { clientId, ok: false, error: err.message || String(err) };
  }
}

async function runLoadTest() {
  const time = Date.now();
  const promises = [];
  for (let i = 0; i < numClients; i++) {
    promises.push(sendRequest(i));
  }

  // all requests will resolve to success/error objects; none will reject
  const results = await Promise.all(promises);

  // summary (optional)
  const success = results.filter(r => r.ok).length;
  const failed = results.length - success;
  const duration = (Date.now() - time) / 1000;
  console.log(`Completed ${results.length} requests in ${duration} seconds: ${success} succeeded, ${failed} failed`);
  // you can also inspect results for per-client details
  // console.log(results);
}

// async function runLoadTest() {
//   let correctResponses = 0;
//   let failedResponses = 0;
//   const startTime = Date.now();
//   let correctResponses = 0;
//   let failedResponses = 0;
//   const startTime = Date.now();
//   for (let i = 0; i < numClients; i++) {
//     const result = await sendRequest(i);
//     if (result.ok) {
//       correctResponses++;
//       console.log("SUCCESS");
//     } else {
//       failedResponses++;
//       console.log("FAILURE");
//     }
//   }
//   const endTime = Date.now();
//   console.log(`Load test completed in ${(endTime - startTime) / 1000} seconds.`);
//   console.log(`Successful responses: ${correctResponses}`);
//   console.log(`Failed responses: ${failedResponses}`);
// }
//     const result = await sendRequest(i);
//     if (result.ok) {
//       correctResponses++;
//       console.log("SUCCESS");
//     } else {
//       failedResponses++;
//       console.log("FAILURE");
//     }
//   }
//   const endTime = Date.now();
//   console.log(`Load test completed in ${(endTime - startTime) / 1000} seconds.`);
//   console.log(`Successful responses: ${correctResponses}`);
//   console.log(`Failed responses: ${failedResponses}`);
// }

runLoadTest();