import type { GadgetModel } from "gadget-server";

// This file describes the schema for the "shopifyLocation" model, go to https://ms-hts-app.gadget.app/edit to view/edit your model in Gadget
// For more information on how to update this file http://docs.gadget.dev

export const schema: GadgetModel = {
  type: "gadget/model-schema/v1",
  storageKey: "DataModel-Shopify-Location",
  fields: {
    deliveredProduct: {
      type: "hasOne",
      child: {
        model: "deliveredProduct",
        belongsToField: "originLocation",
      },
      storageKey: "-JfY00ICfSRC",
    },
  },
  shopify: {
    fields: [
      "active",
      "address1",
      "address2",
      "checkouts",
      "city",
      "country",
      "countryCode",
      "fulfillments",
      "legacy",
      "name",
      "orders",
      "phone",
      "province",
      "provinceCode",
      "retailOrders",
      "shop",
      "shopifyCreatedAt",
      "shopifyUpdatedAt",
      "zipCode",
    ],
  },
};
