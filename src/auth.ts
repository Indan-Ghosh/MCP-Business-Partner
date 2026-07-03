import express = require("express");
import xsenv = require("@sap/xsenv");
import xssecModule = require("@sap/xssec");

const { XsuaaService, createSecurityContext } = xssecModule;

let xsuaaService: InstanceType<typeof XsuaaService> | undefined;

function getXsuaaService(): InstanceType<typeof XsuaaService> {
  if (!xsuaaService) {
    const services = xsenv.getServices({ uaa: { tag: "xsuaa" } }) as { uaa: any };
    xsuaaService = new XsuaaService(services.uaa);
  }
  return xsuaaService;
}

const requireAuth: express.RequestHandler = async (req, res, next) => {
  try {
    const authHeader = req.headers["authorization"];
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      res.status(401).json({ error: "Missing Authorization: Bearer <token> header" });
      return;
    }
    const jwt = authHeader.substring(7);
    const service = getXsuaaService();
    await createSecurityContext(service, { jwt });
    next();
  } catch (err: any) {
    const message = err?.message ?? String(err);
    res.status(401).json({ error: `Invalid token: ${message}` });
  }
};

export = requireAuth;
