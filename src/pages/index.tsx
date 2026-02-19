// src/pages/index.tsx

import { useAppBridge, actions } from "@saleor/app-sdk/app-bridge";
import { Box, Button, Input, Text } from "@saleor/macaw-ui";
import { NextPage } from "next";
import { useEffect, useState } from "react";

type SubmitStatus = "idle" | "submitting" | "waiting" | "error";

const IndexPage: NextPage = () => {
  const { appBridgeState, appBridge } = useAppBridge();

  const [form, setForm] = useState({
    instanceUrl: "",
    storeId: "",
    storefrontUrl: "",
  });

  const [isConfigured, setIsConfigured] = useState(false);
  const [submitStatus, setSubmitStatus] = useState<SubmitStatus>("idle");
  const [errorMessage, setErrorMessage] = useState("");
  const [disconnecting, setDisconnecting] = useState(false);

  // Pre-fill form if config exists
  useEffect(() => {
    const saleorApiUrl = appBridgeState?.saleorApiUrl;
    if (!saleorApiUrl) return;

    fetch(`/api/btcpay-config?saleorApiUrl=${encodeURIComponent(saleorApiUrl)}`)
      .then((r) => r.json())
      .then((data) => {
        if (data.config?.apiKey) {
          setForm({
            instanceUrl: data.config.instanceUrl ?? "",
            storeId: data.config.storeId ?? "",
            storefrontUrl: data.config.storefrontUrl ?? "",
          });
          setIsConfigured(true);
          sessionStorage.removeItem("btcpay_auth_status");
        }
      })
      .catch(() => {});
  }, [appBridgeState?.saleorApiUrl]);

  const handleChange =
    (field: keyof typeof form) =>
    (e: React.ChangeEvent<HTMLInputElement>) => {
      setForm((prev) => ({ ...prev, [field]: e.target.value }));
    };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitStatus("submitting");
    setErrorMessage("");

    try {
      const res = await fetch("/api/btcpay-auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          saleorApiUrl: appBridgeState?.saleorApiUrl ?? "",
        }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error ?? "Failed to start authorization");
      }

      const { authUrl } = await res.json();
      appBridge?.dispatch(actions.Redirect({ newContext: true, to: authUrl }));
      sessionStorage.setItem("btcpay_auth_status", "waiting");
      setSubmitStatus("waiting");
    } catch (err: any) {
      setErrorMessage(err.message ?? "Something went wrong");
      setSubmitStatus("error");
    }
  };

  const handleDisconnect = async () => {
    setDisconnecting(true);
    setErrorMessage("");

    try {
      const saleorApiUrl = appBridgeState?.saleorApiUrl ?? "";

      // Step 1 — Delete API key from BTCPay + config from Saleor
      const res = await fetch("/api/btcpay-disconnect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ saleorApiUrl }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error ?? "Failed to disconnect");
      }

      // Reset form
      setForm({ instanceUrl: "", storeId: "", storefrontUrl: "" });
      setIsConfigured(false);
      setSubmitStatus("idle");
    } catch (err: any) {
      setErrorMessage(err.message ?? "Failed to disconnect");
    } finally {
      setDisconnecting(false);
    }
  };

  return (
    <Box padding={8} display="flex" flexDirection="column" gap={6}>
      <Box>
        <Text as="p" marginTop={2} color="default2">
          Connect your self-hosted BTCPay Server to accept Bitcoin payments.
        </Text>
      </Box>

      {submitStatus === "waiting" ? (
        <Box padding={6} backgroundColor="default2" borderRadius={4} style={{ maxWidth: "600px" }}>
          <Text size={5} display="block" fontWeight="bold">Waiting for authorization...</Text>
          <Text size={4} color="default2" display="block" marginTop={2}>
            A BTCPay authorization page has opened in a new tab.
            Approve the request there, then come back and refresh this page.
          </Text>
          <Box marginTop={4}>
            <Button onClick={() => {
              sessionStorage.removeItem("btcpay_auth_status");
              window.location.reload();
            }}>
              I have authorized — refresh
            </Button>
          </Box>
        </Box>
      ) : (
        <Box
          as="form"
          display="flex"
          flexDirection="column"
          gap={6}
          style={{ maxWidth: "600px" }}
          onSubmit={handleSubmit}
        >
          {isConfigured && (
            <Text color="success1" size={4} fontWeight="bold">
              ✓ BTCPay Server is connected
            </Text>
          )}

          <Input
            required
            label="BTCPay Server URL"
            placeholder="https://btcpay.yourdomain.com"
            type="url"
            value={form.instanceUrl}
            onChange={handleChange("instanceUrl")}
            disabled={isConfigured}
          />
          <Input
            required
            label="Store ID"
            placeholder="yourStoreId"
            value={form.storeId}
            onChange={handleChange("storeId")}
            disabled={isConfigured}
          />
          <Input
            required
            label="Storefront URL"
            placeholder="https://yourstore.com"
            type="url"
            value={form.storefrontUrl}
            onChange={handleChange("storefrontUrl")}
            disabled={isConfigured}
            helperText="Customers are redirected here after completing payment"
          />

          {errorMessage && (
            <Text color="critical1">✗ {errorMessage}</Text>
          )}

          <Box display="flex" alignItems="center" gap={4}>
            {isConfigured ? (
              <Button
                variant="secondary"
                onClick={handleDisconnect}
                disabled={disconnecting}
              >
                {disconnecting ? "Disconnecting..." : "Disconnect BTCPay"}
              </Button>
            ) : (
              <Button type="submit" disabled={submitStatus === "submitting"}>
                {submitStatus === "submitting" ? "Please wait..." : "Connect to BTCPay →"}
              </Button>
            )}
          </Box>
        </Box>
      )}
    </Box>
  );
};

export default IndexPage;