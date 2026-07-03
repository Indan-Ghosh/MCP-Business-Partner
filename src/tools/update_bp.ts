import mcpModule = require("@modelcontextprotocol/sdk/server/mcp.js");
import zod = require("zod");
import httpClient = require("@sap-cloud-sdk/http-client");
const { z } = zod;
const { executeHttpRequest } = httpClient;
type McpServer = mcpModule.McpServer;

const BP_DEST = "S4H_BP_DEST";

function registerUpdateBpTool(server: McpServer) {
  server.registerTool("update_bp", {
    description: "Update a SAP Business Partner",
    inputSchema: {
      businessPartnerId: z.string().describe("BP number to update"),
      newName: z.string().optional().describe("New OrganizationBPName1"),
      searchTerm: z.string().optional().describe("New SearchTerm1 (max 20 chars)"),
    },
  }, async ({ businessPartnerId, newName, searchTerm }) => {
    try {
      const entityPath = `/A_BusinessPartner('${businessPartnerId}')`;

      const getResponse = await executeHttpRequest(
        { destinationName: BP_DEST },
        {
          method: "get",
          url: `${entityPath}?$select=BusinessPartner&$format=json`,
          headers: { Accept: "application/json" },
        },
      );

      const etag = getResponse.headers["etag"] as string | undefined;

      const data: Record<string, string> = {};
      if (newName) data["OrganizationBPName1"] = newName;
      if (searchTerm) data["SearchTerm1"] = searchTerm;

      if (Object.keys(data).length === 0) {
        return {
          content: [{
            type: "text" as const,
            text: "No fields to update. Provide newName or searchTerm.",
          }],
        };
      }

      const patchHeaders: Record<string, string> = {
        "Content-Type": "application/json",
        Accept: "application/json",
      };
      if (etag) {
        patchHeaders["If-Match"] = etag;
      }

      await executeHttpRequest(
        { destinationName: BP_DEST },
        {
          method: "patch",
          url: entityPath,
          headers: patchHeaders,
          data,
        },
      );

      return {
        content: [{
          type: "text" as const,
          text: `Business Partner ${businessPartnerId} updated successfully.`,
        }],
      };
    } catch (err: any) {
      const message = err?.message ?? String(err);
      const rootCause = err?.cause?.message ?? "";
      const details = rootCause ? `${message} — Cause: ${rootCause}` : message;
      throw new Error(`Failed to update BP '${businessPartnerId}': ${details}`);
    }
  });
}

export = registerUpdateBpTool;
