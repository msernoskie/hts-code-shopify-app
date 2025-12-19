import type { GadgetSettings } from "gadget-server";

export const settings: GadgetSettings = {
  type: "gadget/settings/v1",
  frameworkVersion: "v1.4.0",
  plugins: {
    connections: {
      shopify: {
        apiVersion: "2025-04",
        enabledModels: [
          "shopifyCheckout",
          "shopifyCustomer",
          "shopifyFulfillment",
          "shopifyFulfillmentEvent",
          "shopifyLocation",
          "shopifyOrder",
          "shopifyOrderLineItem",
          "shopifyProduct",
          "shopifyProductVariant",
          "shopifyShippingAddress",
        ],
        type: "partner",
        scopes: [
          "read_assigned_fulfillment_orders",
          "read_checkouts",
          "read_customers",
          "read_fulfillments",
          "read_locations",
          "read_orders",
          "read_products",
          "read_shipping",
        ],
      },
    },
  },
};
