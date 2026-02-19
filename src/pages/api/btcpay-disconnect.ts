import { NextApiRequest, NextApiResponse } from "next";
import { saleorApp } from "../../saleor-app";
import { getConfig, deleteConfig } from "../../lib/btcpayConfigManager";

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

  const { saleorApiUrl } = req.body as { saleorApiUrl: string };
  if (!saleorApiUrl) return res.status(400).json({ error: "Missing saleorApiUrl" });

  const authData = await saleorApp.apl.get(saleorApiUrl);
  if (!authData) return res.status(401).json({ error: "Not registered" });

  const config = await getConfig(saleorApiUrl, authData.token);
  if (config?.apiKey && config?.instanceUrl) {
    try {
      await fetch(`${config.instanceUrl}/api/v1/api-keys/current`, {
        method: "DELETE",
        headers: {
          Authorization: `token ${config.apiKey}`,
        },
      });
    } catch (err) {
      console.warn("Could not delete BTCPay API key:", err);
    }
  }
  
  try {
    await deleteConfig(saleorApiUrl, authData.token);
    return res.status(200).json({ ok: true });
  } catch (err) {
    console.error("Failed to delete Saleor config:", err);
    return res.status(500).json({ error: "Failed to delete configuration" });
  }
}