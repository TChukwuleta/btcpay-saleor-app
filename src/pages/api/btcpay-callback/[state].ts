import { NextApiRequest, NextApiResponse } from "next";
import { saleorApp } from "../../../saleor-app";
import { setConfig } from "../../../lib/btcpayConfigManager";

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

  const { apiKey } = req.body as { apiKey?: string };
  const { state } = req.query as { state: string };

  if (!apiKey) return res.redirect("/btcpay-result?error=missing_key");
  if (!state) return res.redirect("/btcpay-result?error=missing_state");

  let parsed: {
    instanceUrl: string;
    storeId: string;
    storefrontUrl: string;
    saleorApiUrl: string;
  };

  try {
    parsed = JSON.parse(Buffer.from(state, "base64url").toString("utf-8"));
  } catch {
    return res.redirect("/btcpay-result?error=invalid_state");
  }

  const authData = await saleorApp.apl.get(parsed.saleorApiUrl);
  if (!authData) return res.redirect("/btcpay-result?error=not_registered");

  try {
    await setConfig(parsed.saleorApiUrl, authData.token, {
      instanceUrl: parsed.instanceUrl,
      storeId: parsed.storeId,
      storefrontUrl: parsed.storefrontUrl,
      apiKey,
    });

    return res.redirect("/btcpay-result?success=true");
  } catch (err) {
    console.error("Failed to save config:", err);
    return res.redirect("/btcpay-result?error=save_failed");
  }
}