import mcpModule = require("@modelcontextprotocol/sdk/server/mcp.js");
import httpTransportModule = require("@modelcontextprotocol/sdk/server/streamableHttp.js");
import typesModule = require("@modelcontextprotocol/sdk/types.js");
import express = require("express");
import validateBearerToken = require("./auth.js");
const crypto = require("node:crypto") as typeof import("node:crypto");
import registerReadBpTool = require("./tools/read_bp.js");
import registerCreateBpTool = require("./tools/create_bp.js");
import registerUpdateBpTool = require("./tools/update_bp.js");
import registerBlockBpTool = require("./tools/block_bp.js");

const { McpServer } = mcpModule;
const { StreamableHTTPServerTransport } = httpTransportModule;
const { isInitializeRequest } = typesModule;

function createServer(): InstanceType<typeof McpServer> {
  const server = new McpServer({
    name: "bp-mcp-server",
    version: "1.0.0",
    description: "CRUD operations on SAP Business Partners via API_BUSINESS_PARTNER"
  });
  registerReadBpTool(server);
  registerCreateBpTool(server);
  registerUpdateBpTool(server);
  registerBlockBpTool(server);
  return server;
}

const app = express();
app.use(express.json());

const transports: Record<string, InstanceType<typeof StreamableHTTPServerTransport>> = {};

// --- Streamable HTTP transport ---

app.all("/mcp", async (req, res) => {
  // Validate XSUAA token only when a Bearer token is present (Joule Studio).
  // Claude Desktop via mcp-remote sends no token and has no OAuth flow to obtain one.
  const authHeader = req.headers["authorization"];
  if (authHeader && authHeader.startsWith("Bearer ")) {
    let passed = false;
    await validateBearerToken(req, res, () => { passed = true; });
    if (!passed) return;
  }
  const sessionId = req.headers["mcp-session-id"] as string | undefined;

  if (sessionId && transports[sessionId]) {
    await transports[sessionId].handleRequest(req, res, req.body);
    return;
  }

  if (!sessionId && req.method === "POST" && isInitializeRequest(req.body)) {
    const transport = new StreamableHTTPServerTransport({
      sessionIdGenerator: () => crypto.randomUUID(),
      onsessioninitialized: (sid) => {
        transports[sid] = transport;
      }
    });
    transport.onclose = () => {
      const sid = transport.sessionId;
      if (sid) delete transports[sid];
    };

    const server = createServer();
    await server.connect(transport);
    await transport.handleRequest(req, res, req.body);
    return;
  }

  res.status(400).json({ jsonrpc: "2.0", error: { code: -32000, message: "Bad Request: No valid session ID provided" }, id: null });
});

// --- Health check ---

app.get("/health", (_req, res) => {
  res.json({ status: "ok" });
});

const PORT = process.env.PORT || 8080;
app.listen(PORT, () => {
  console.log(`BP MCP Server running on port ${PORT}`);
});
