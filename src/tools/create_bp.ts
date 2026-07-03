import mcpModule = require("@modelcontextprotocol/sdk/server/mcp.js");
import zod = require("zod");
import httpClient = require("@sap-cloud-sdk/http-client");
const { z } = zod;
const { executeHttpRequest } = httpClient;
type McpServer = mcpModule.McpServer;

const BP_DEST = "S4H_BP_DEST";

function registerCreateBpTool(server: McpServer) {
  server.registerTool("create_bp", {
    description: "Create a new SAP Business Partner",
    inputSchema: {
      category: z.string().describe("1=Person, 2=Organisation, 3=Group"),
      grouping: z.string().describe("BP grouping key (number range)"),
      name: z.string().describe("OrganizationBPName1 (org) or FirstName (person)"),
      lastName: z.string().optional().describe("LastName for persons"),
      country: z.string().optional().describe("Country key e.g. DE, SG, IN"),
      city: z.string().optional().describe("CityName for address"),
      language: z.string().optional().describe("Correspondence language e.g. EN"),
    },
  }, async ({ category, grouping, name, lastName, country, city, language }) => {
    try {
      const body: Record<string, any> = {
        BusinessPartnerCategory: category,
        BusinessPartnerGrouping: grouping,
      };

      if (category === "2") {
        body["OrganizationBPName1"] = name;
      } else {
        body["FirstName"] = name;
        if (lastName) body["LastName"] = lastName;
      }
      if (language) body["CorrespondenceLanguage"] = language;

      if (country && city) {
        body["to_BusinessPartnerAddress"] = [{
          Country: country,
          CityName: city,
          Language: language ?? "EN",
        }];
      }

      const response = await executeHttpRequest(
        { destinationName: BP_DEST },
        {
          method: "post",
          url: "/A_BusinessPartner",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          data: body,
        },
      );

      const result = response.data as any;
      const bpId = result.d?.BusinessPartner ?? "unknown";

      return {
        content: [{
          type: "text" as const,
          text: `Business Partner created successfully. BP Number: ${bpId}`,
        }],
      };
    } catch (err: any) {
      const message = err?.message ?? String(err);
      const rootCause = err?.cause?.message ?? "";
      const details = rootCause ? `${message} — Cause: ${rootCause}` : message;
      throw new Error(`Failed to create BP: ${details}`);
    }
  });
}

export = registerCreateBpTool;
