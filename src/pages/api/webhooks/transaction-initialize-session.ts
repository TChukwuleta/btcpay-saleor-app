import { SaleorSyncWebhook } from "@saleor/app-sdk/handlers/next";
import { saleorApp } from "../../../saleor-app";
import { getConfig } from "../../../lib/btcpayConfigManager";
import { 
    UntypedTransactionInitializeSessionSubscriptionDocument,
    type TransactionInitializeSessionPayloadFragment
 } from "../../../../generated/graphql";


async function createBTCPayInvoice(
  btcpayUrl: string,
  storeId: string,
  amount: any,
  currency: string,
  transactionId: string,
  metadata: any
) {
  console.log("Transaction Initialize redirect url:", metadata.redirectURL);
  const response = await fetch(`${btcpayUrl}/plugins/${storeId}/saleor/api/create-invoice`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      amount: amount.toString(),
      currency,
      metadata,
      redirectUrl: metadata.redirectURL,
      transactionId,
    })
  });
  if (!response.ok) {
    const error = await response.text();
    throw new Error(`BTCPay API error: ${error}`);
  }
  return await response.json();
}


export const transactionInitializeSessionWebhook =
  new SaleorSyncWebhook<TransactionInitializeSessionPayloadFragment>({
    name: "Transaction Initialize Session",
    webhookPath: "/api/webhooks/transaction-initialize-session",
    event: "TRANSACTION_INITIALIZE_SESSION",
    apl: saleorApp.apl,
    query: UntypedTransactionInitializeSessionSubscriptionDocument
  });

  
export default transactionInitializeSessionWebhook.createHandler(async (req, res, ctx) => {
    const { payload, event, baseUrl, authData } = ctx;
    console.log("Transaction Initialize Session authData:", authData);       

    try {
        const config = await getConfig(authData.saleorApiUrl, authData.token);
        if (!config) {
          return res.status(200).json({
            result: "CHARGE_FAILURE",
            amount: payload.action.amount,
            message: "BTCPay is not configured. Please set up the BTCPay app in the Dashboard",
          });
        }

        // A real-world TRANSACTION_INITIALIZE_SESSION webhook handler might:
        // Call the payment provider API (to, for example, create a payment intent).
        // Process the response from the payment provider and return it.
        const amount = parseFloat(payload.action.amount.toString());
        const currency = payload.action.currency;
        const btcpayInvoice = await createBTCPayInvoice(
          config.instanceUrl, config.storeId, amount, currency, payload.transaction.id,
          {
            saleorTransactionPayload: payload,
            redirectURL: `${baseUrl}/payment/return?transaction=${payload.transaction.id}`
          }
        );
        return res.status(200).json({
            result: "CHARGE_ACTION_REQUIRED",
            amount: payload.action.amount,
            pspReference: btcpayInvoice.id,
            data: {
              url: btcpayInvoice.checkoutLink,
              invoiceId: btcpayInvoice.id
            },
            externalUrl: btcpayInvoice.checkoutLink,
            message: "Redirect customer to BTCPay to complete payment"
        });
    } catch (error: any) {
        return res.status(200).json({
            result: "CHARGE_FAILURE",
            amount: payload.action.amount,
            message: `BTCPay error: ${error.message}`
        });
    }
  }
);


export const config = {
  api: { bodyParser: false }
};