import type { GadgetModel } from "gadget-server";

// This file describes the schema for the "htsCode" model, go to https://ms-hts-app.gadget.app/edit to view/edit your model in Gadget
// For more information on how to update this file http://docs.gadget.dev

export const schema: GadgetModel = {
  type: "gadget/model-schema/v1",
  storageKey: "r7Z2vk6GmOcj",
  comment:
    "This model represents Harmonized Tariff Schedule (HTS) codes and their associated tariff information, used for international trade and customs purposes.",
  fields: {
    category: { type: "string", storageKey: "Vu_bZwdr29Nu" },
    code: {
      type: "string",
      validations: { required: true },
      storageKey: "c_NAOQghfX0o",
    },
    countryOfOrigin: { type: "string", storageKey: "VTtO31cnSrKe" },
    deliveredProduct: {
      type: "hasOne",
      child: {
        model: "deliveredProduct",
        belongsToField: "deliveredProductHtsCode",
      },
      storageKey: "OsGV8-kso5bY",
    },
    description: {
      type: "string",
      validations: { required: true },
      storageKey: "naVfdhvG_35_",
    },
    notes: { type: "string", storageKey: "E3zcxYUzXm0X" },
    shop: {
      type: "belongsTo",
      validations: { required: true },
      parent: { model: "shopifyShop" },
      storageKey: "P37F_ZDw3YsQ",
    },
    tariffRate: {
      type: "number",
      decimals: 2,
      storageKey: "0cXvX6vULcer",
    },
  },
};
