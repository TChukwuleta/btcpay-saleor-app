import https from "https";
import http from "http";

export interface BtcpayConfig {
  instanceUrl: string;
  storeId: string;
  storefrontUrl: string;
  apiKey: string;
}

const METADATA_KEY = "btcpay.config";

const GET_APP_ID_AND_METADATA = /* GraphQL */ `
  query GetAppMetadata {
    app {
      id
      privateMetadata {
        key
        value
      }
    }
  }
`;

const UPDATE_PRIVATE_METADATA = /* GraphQL */ `
  mutation UpdatePrivateMetadata($id: ID!, $input: [MetadataInput!]!) {
    updatePrivateMetadata(id: $id, input: $input) {
      errors { field message }
      item {
        privateMetadata { key value }
      }
    }
  }
`;

const DELETE_PRIVATE_METADATA = /* GraphQL */ `
  mutation DeletePrivateMetadata($id: ID!, $keys: [String!]!) {
    deletePrivateMetadata(id: $id, keys: $keys) {
      errors { field message }
    }
  }
`;

function httpRequest(url: string, body: string, token: string): Promise<any> {
  return new Promise((resolve, reject) => {
    const parsed = new URL(url);
    const isHttps = parsed.protocol === "https:";
    const lib = isHttps ? https : http;

    const options = {
      hostname: parsed.hostname,
      port: parsed.port || (isHttps ? 443 : 80),
      path: parsed.pathname,
      method: "POST",
      family: 4, // force IPv4 — fixes Node.js IPv6 timeout issue
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${token}`,
        "Content-Length": Buffer.byteLength(body),
      },
    };

    const req = lib.request(options, (res) => {
      let data = "";
      res.on("data", (chunk) => { data += chunk; });
      res.on("end", () => {
        try {
          resolve(JSON.parse(data));
        } catch {
          reject(new Error("Failed to parse response"));
        }
      });
    });

    req.on("error", reject);
    req.write(body);
    req.end();
  });
}

async function gqlRequest(
  saleorApiUrl: string,
  token: string,
  query: string,
  variables?: Record<string, unknown>
) {
  const body = JSON.stringify({ query, variables });
  return httpRequest(saleorApiUrl, body, token);
}

async function getAppIdAndMetadata(saleorApiUrl: string, token: string) {
  const result = await gqlRequest(saleorApiUrl, token, GET_APP_ID_AND_METADATA);
  return result.data?.app ?? null;
}

export async function getConfig(
  saleorApiUrl: string,
  token: string
): Promise<BtcpayConfig | null> {
  const app = await getAppIdAndMetadata(saleorApiUrl, token);
  if (!app) return null;

  const entry = (app.privateMetadata as { key: string; value: string }[]).find(
    (m) => m.key === METADATA_KEY
  );

  if (!entry) return null;

  try {
    return JSON.parse(entry.value) as BtcpayConfig;
  } catch {
    return null;
  }
}

export async function setConfig(
  saleorApiUrl: string,
  token: string,
  config: BtcpayConfig
): Promise<void> {
  const app = await getAppIdAndMetadata(saleorApiUrl, token);
  if (!app) throw new Error("Could not fetch app from Saleor");

  const result = await gqlRequest(saleorApiUrl, token, UPDATE_PRIVATE_METADATA, {
    id: app.id,
    input: [{ key: METADATA_KEY, value: JSON.stringify(config) }],
  });

  const errors = result.data?.updatePrivateMetadata?.errors ?? [];
  if (errors.length > 0) throw new Error(`Metadata update failed: ${JSON.stringify(errors)}`);
}

export async function deleteConfig(
  saleorApiUrl: string,
  token: string
): Promise<void> {
  const app = await getAppIdAndMetadata(saleorApiUrl, token);
  if (!app) throw new Error("Could not fetch app from Saleor");

  await gqlRequest(saleorApiUrl, token, DELETE_PRIVATE_METADATA, {
    id: app.id,
    keys: [METADATA_KEY],
  });
}
