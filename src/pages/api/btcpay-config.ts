import { NextApiRequest, NextApiResponse } from "next";
import { saleorApp } from "../../saleor-app";
import { getConfig, deleteConfig } from "../../lib/btcpayConfigManager";

export default async function handler(req: NextApiRequest, res: NextApiResponse) {

  if (req.method === "GET") {
    const saleorApiUrl = req.query.saleorApiUrl as string;
    if (!saleorApiUrl) return res.status(400).json({ error: "Missing saleorApiUrl" });

    const authData = await saleorApp.apl.get(saleorApiUrl);
    if (!authData) return res.status(200).json({ config: null });

    try {
      const config = await getConfig(saleorApiUrl, authData.token);
      return res.status(200).json({ config: config ?? null });
    } catch {
      return res.status(200).json({ config: null });
    }
  }

  if (req.method === "DELETE") {
    const token = req.headers["authorization-bearer"] as string;
    const saleorApiUrl = req.headers["saleor-api-url"] as string;
    if (!token || !saleorApiUrl) return res.status(401).json({ error: "Unauthorized" });

    try {
      await deleteConfig(saleorApiUrl, token);
      return res.status(200).json({ ok: true });
    } catch {
      return res.status(500).json({ error: "Failed to delete configuration" });
    }
  }

  return res.status(405).json({ error: "Method not allowed" });
}