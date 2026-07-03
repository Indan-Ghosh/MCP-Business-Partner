import mcpModule = require("@modelcontextprotocol/sdk/server/mcp.js");
import zod = require("zod");
import httpClient = require("@sap-cloud-sdk/http-client");
const { z } = zod;
const { executeHttpRequest } = httpClient;
type McpServer = mcpModule.McpServer;

const BP_DEST = "S4H_BP_DEST";
const BP_PATH = "/A_BusinessPartner";

function registerReadBpTool(server: McpServer) {
  server.registerTool("read_bp", {
    description: "Read SAP Business Partner data",
    inputSchema: {
      businessPartnerId: z.string().optional().describe("BP number. Omit to list all."),
      searchTerm: z.string().optional().describe("Filter by SearchTerm1 (max 20 chars)"),
    },
  }, async ({ businessPartnerId, searchTerm }) => {
    try {
      const vcap = process.env["VCAP_SERVICES"];
      if (!vcap) {
        throw new Error("VCAP_SERVICES not set — no service bindings found. Ensure destination-service-instance and xsuaa-service-instance are bound.");
      }

      const parsed = JSON.parse(vcap);
      const destBindings = parsed["destination"] ?? [];
      const xsuaaBindings = parsed["xsuaa"] ?? [];

      if (destBindings.length === 0) {
        throw new Error("No 'destination' service binding found in VCAP_SERVICES. Available services: " + Object.keys(parsed).join(", "));
      }
      if (xsuaaBindings.length === 0) {
        throw new Error("No 'xsuaa' service binding found in VCAP_SERVICES. Available services: " + Object.keys(parsed).join(", "));
      }

      const SELECT = "BusinessPartner,BusinessPartnerFullName,BusinessPartnerCategory,SearchTerm1,BusinessPartnerIsBlocked";
      let path = BP_PATH;

      if (businessPartnerId) {
        path += `('${businessPartnerId}')`;
      }

      const params: Record<string, string> = {
        $select: SELECT,
        $format: "json",
      };
      if (searchTerm) {
        params["$filter"] = `SearchTerm1 eq '${searchTerm}'`;
      }
      if (!businessPartnerId) {
        params["$top"] = "50";
      }

      const queryString = Object.entries(params)
        .map(([k, v]) => `${k}=${encodeURIComponent(v)}`)
        .join("&");

      const response = await executeHttpRequest(
        { destinationName: BP_DEST },
        {
          method: "get",
          url: `${path}?${queryString}`,
          headers: { Accept: "application/json" },
        },
      );

      const data = response.data as any;
      const entries: any[] = data.d?.results ?? (data.d ? [data.d] : []);

      return {
        content: [{
          type: "text" as const,
          text: JSON.stringify(entries.map((bp: any) => ({
            id: bp.BusinessPartner,
            name: bp.BusinessPartnerFullName,
            category: bp.BusinessPartnerCategory,
            searchTerm: bp.SearchTerm1,
            blocked: bp.BusinessPartnerIsBlocked,
          })), null, 2),
        }],
      };
    } catch (err: any) {
      const message = err?.message ?? String(err);
      const rootCause = err?.cause?.message ?? "";
      const details = rootCause ? `${message} — Cause: ${rootCause}` : message;
      throw new Error(`Failed to load destination '${BP_DEST}': ${details}`);
    }
  });
}

export = registerReadBpTool;
