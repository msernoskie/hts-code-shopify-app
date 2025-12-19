import type { GadgetModel } from "gadget-server";

// This file describes the schema for the "deliveredProduct" model, go to https://ms-hts-app.gadget.app/edit to view/edit your model in Gadget
// For more information on how to update this file http://docs.gadget.dev

export const schema: GadgetModel = {
  type: "gadget/model-schema/v1",
  storageKey: "TsKw15YdJM9-",
  comment:
    "This model represents a delivered product, storing details about its shipping and logistics. It is used to track the status of products after they have been shipped and to store relevant customs and tariff information.",
  fields: {
    deliveredDate: {
      type: "dateTime",
      includeTime: true,
      storageKey: "eEkVAoJaKnP_",
    },
    deliveredProductHtsCode: {
      type: "string",
      validations: { required: true },
      storageKey: "NkWqlxTsscJK",
    },
    destinationAddress: { type: "json", storageKey: "5-Yf2k_CQodq" },
    fulfillment: {
      type: "belongsTo",
      validations: { required: true },
      parent: { model: "shopifyFulfillment" },
      storageKey: "Z41F-SemhOEM",
    },
    fulfillmentEvent: {
      type: "belongsTo",
      parent: { model: "shopifyFulfillmentEvent" },
      storageKey: "d2KbbJPGpmhj",
    },
    isReviewed: {
      type: "boolean",
      default: false,
      storageKey: "tNfmnDs6qeb-",
    },
    order: {
      type: "belongsTo",
      validations: { required: true },
      parent: { model: "shopifyOrder" },
      storageKey: "Nsk3ZOI9UGNZ",
    },
    originLocation: {
      type: "belongsTo",
      parent: { model: "shopifyLocation" },
      storageKey: "fmZmbmTcylEC",
    },
    product: {
      type: "belongsTo",
      validations: { required: true },
      parent: { model: "shopifyProduct" },
      storageKey: "6CsWE6BIvokX",
    },
    shippedDate: {
      type: "dateTime",
      includeTime: true,
      storageKey: "Dg4uaDcB-yNn",
    },
    shop: {
      type: "belongsTo",
      validations: { required: true },
      parent: { model: "shopifyShop" },
      storageKey: "BeTjMGp7nB4k",
    },
    status: {
      type: "enum",
      acceptMultipleSelections: false,
      acceptUnlistedOptions: false,
      options: [
        "pending",
        "in_transit",
        "delivered",
        "exception",
        "returned",
      ],
      validations: { required: true },
      storageKey: "k2dGXYpJ6gGk",
    },
    tariffPaid: {
      type: "number",
      decimals: 2,
      storageKey: "-etevFypyf4s",
    },
    trackingCompany: { type: "string", storageKey: "ponppn9XZ7kH" },
    trackingNumber: { type: "string", storageKey: "-wIev8HQ43su" },
    trackingUrl: { type: "url", storageKey: "XS-fzn3XVYX4" },
  },
};
