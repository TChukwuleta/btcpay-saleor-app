import { SaleorSyncWebhook } from "@saleor/app-sdk/handlers/next";
import { saleorApp } from "../../../saleor-app";
import { 
    UntypedPaymentGatewayInitializeSessionDocument,
    type PaymentGatewayInitializeSessionEventFragment
 } from "../../../../generated/graphql";

export const paymentGatewayInitializeSessionSyncWebhook =
  new SaleorSyncWebhook<PaymentGatewayInitializeSessionEventFragment>({
    name: "Paymenty Gateway Initialize Session",
    webhookPath: "/api/webhooks/payment-gateway-initialize-session",
    event: "PAYMENT_GATEWAY_INITIALIZE_SESSION",
    apl: saleorApp.apl,
    query: UntypedPaymentGatewayInitializeSessionDocument,
  });

export default paymentGatewayInitializeSessionSyncWebhook.createHandler(async (req, res, ctx) => {
    const { payload, event, baseUrl, authData } = ctx;
    return res.status(200).json({
      data: {
          provider: "btcpay",
          name: "Bitcoin (BTCPay Server)",
          paymentMethods: [
          { type: "redirect", name: "Bitcoin (on-chain)" }
          ],
          errors: [],
      },
    });
  }
);
  
export const config = {
  api: { bodyParser: false }
};