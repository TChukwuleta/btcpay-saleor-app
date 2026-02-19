import { Box, Button, Text } from "@saleor/macaw-ui";
import { NextPage } from "next";
import { useRouter } from "next/router";

const BtcpayResultPage: NextPage = () => {
  const router = useRouter();
  const { success, error } = router.query;

  const errorMessages: Record<string, string> = {
    missing_key: "BTCPay did not return an API key.",
    session_expired: "Session expired. Please try again.",
    invalid_state: "Invalid session. Please try again.",
    not_registered: "Saleor instance not registered. Please reinstall the app.",
    save_failed: "Failed to save configuration. Please try again.",
  };

  return (
    <Box padding={8} display="flex" flexDirection="column" alignItems="center" gap={6}>
      {success && (
        <Box display="flex" flexDirection="column" alignItems="center" gap={4}>
          <Text size={9}>✓</Text>
          <Text size={7} as="h1">BTCPay Server connected!</Text>
          <Text color="default2">You can close this tab and return to the Dashboard.</Text>
          <Button onClick={() => window.close()}>Close this tab</Button>
        </Box>
      )}

      {error && (
        <Box display="flex" flexDirection="column" alignItems="center" gap={4}>
          <Text size={9}>✗</Text>
          <Text size={7} as="h1">Authorization failed</Text>
          <Text color="critical1">{errorMessages[error as string] ?? "Something went wrong."}</Text>
          <Text color="default2">Close this tab and try again from the Dashboard.</Text>
        </Box>
      )}
    </Box>
  );
};

export default BtcpayResultPage;