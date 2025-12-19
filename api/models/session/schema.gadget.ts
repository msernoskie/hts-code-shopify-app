import type { GadgetModel } from "gadget-server";

// This file describes the schema for the "session" model, go to https://ms-hts-app.gadget.app/edit to view/edit your model in Gadget
// For more information on how to update this file http://docs.gadget.dev

export const schema: GadgetModel = {
  type: "gadget/model-schema/v1",
  storageKey: "lNl1jedO2-GP",
  fields: {
    roles: {
      type: "roleList",
      default: ["unauthenticated"],
      storageKey: "anfoRlFpl_n5",
    },
  },
  shopify: { fields: ["shop", "shopifySID"] },
};
