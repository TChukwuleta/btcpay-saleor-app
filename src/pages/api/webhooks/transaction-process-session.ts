import { SaleorSyncWebhook } from "@saleor/app-sdk/handlers/next";
import { saleorApp } from "../../../saleor-app";
import { getConfig } from "../../../lib/btcpayConfigManager";
import { 
    UntypedTransactionProcessSessionSubscriptionDocument,
    type TransactionProcessSessionPayloadFragment
 } from "../../../../generated/graphql";


 async function getBTCPayInvoice(btcpayUrl: string, storeId: string, invoiceId: string, transactionId: string) {
  const response = await fetch(
    `${btcpayUrl}/plugins/${storeId}/saleor/api/invoice/${invoiceId}/verify/${transactionId}`,
    { method: "GET" }
  );
  if (!response.ok) {
    throw new Error(`Failed to fetch invoice: ${response.statusText}`);
  }
  return await response.json();
}

export const transactionProcessSessionWebhook =
  new SaleorSyncWebhook<TransactionProcessSessionPayloadFragment>({
    name: "Transaction Process Session",
    webhookPath: "/api/webhooks/transaction-process-session",
    event: "TRANSACTION_PROCESS_SESSION",
    apl: saleorApp.apl,
    query: UntypedTransactionProcessSessionSubscriptionDocument,
  });
  

export default transactionProcessSessionWebhook.createHandler(async (req, res, ctx) => {
    const { payload, event, baseUrl, authData } = ctx;
    const amount = parseFloat(payload.action.amount.toString());

    // A real-world TRANSACTION_PROCESS_SESSION webhook handler might:
    // Call the payment provider API to confirm the payment status.
    // Return either CHARGE_SUCCESS, CHARGE_FAILURE or CHARGE_ACTION_REQUIRED (if there are multiple checks required).
    try {
      const config = await getConfig(authData.saleorApiUrl, authData.token);
      if (!config) {
        return res.status(200).json({
          result: "CHARGE_FAILURE",
          amount,
          message: "BTCPay is not configured. Please set up the BTCPay app in the Dashboard.",
        });
      }
      if (!payload.transaction.pspReference) {
        return res.status(200).json({
          result: "CHARGE_FAILURE",
          amount,
          message: "Payment not initialized",
        });
      }
      const invoice = await getBTCPayInvoice(
        config.instanceUrl, config.storeId, payload.transaction.pspReference, payload.transaction.id
      );
      const statusMap: Record<string, string> = {
        "Settled": "CHARGE_SUCCESS",
        "Processing": "CHARGE_SUCCESS",
        "Expired": "CHARGE_FAILURE",
        "Invalid": "CHARGE_FAILURE",
        "New": "CHARGE_ACTION_REQUIRED",
      };
      const result = statusMap[invoice.status] || "CHARGE_ACTION_REQUIRED";
      return res.status(200).json({
        result: result,
        amount: payload.action.amount,
        pspReference: invoice.id,
      });
    } catch (error) {
      return res.status(200).json({
        result: "CHARGE_FAILURE",
        amount: payload.action.amount,
        pspReference: crypto.randomUUID(),
      });
    }
  }
);


export const config = {
  api: { bodyParser: false }
};