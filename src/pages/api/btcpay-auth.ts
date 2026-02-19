import { NextApiRequest, NextApiResponse } from "next";

export default function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

  const { instanceUrl, storeId, storefrontUrl, saleorApiUrl } = req.body;

  if (!instanceUrl || !storeId || !storefrontUrl || !saleorApiUrl) {
    return res.status(400).json({ error: "All fields are required" });
  }
  const clean = instanceUrl.replace(/\/+$/, "");

  const state = Buffer.from(JSON.stringify({
    instanceUrl: clean,
    storeId: storeId.trim(),
    storefrontUrl: storefrontUrl.replace(/\/+$/, ""),
    saleorApiUrl,
  })).toString("base64");

  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? `https://${req.headers.host}`;
  const callbackUrl = `${appUrl}/api/btcpay-callback/${state}`;
  const authUrl = new URL(`${clean}/api-keys/authorize`);
  authUrl.searchParams.set("applicationName", "Saleor BTCPay");
  authUrl.searchParams.set("redirect", callbackUrl);
  authUrl.searchParams.set("strict", "true");
  authUrl.searchParams.append("permissions", `btcpay.store.cancreateinvoice:${storeId}`);
  authUrl.searchParams.append("permissions", `btcpay.store.canviewinvoices:${storeId}`);
  authUrl.searchParams.append("permissions", `btcpay.store.webhooks.canmodifywebhooks:${storeId}`);
  return res.status(200).json({ authUrl: authUrl.toString() });
}