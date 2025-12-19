import { applyParams, save, ActionOptions } from "gadget-server";
import { preventCrossShopDataAccess } from "gadget-server/shopify";

export const params = {
  id: { type: "string" },
  htsCodeId: { type: "string", required: true },
  notes: { type: "string" },
  overrideWarning: { type: "boolean", default: false }
};

export const run: ActionRun = async ({ params, record, logger, api, connections }) => {
  applyParams(params, record);
  await preventCrossShopDataAccess(params, record);
  
  // Validate HTS code exists and get it
  const htsCode = await api.htsCode.findOne(params.htsCodeId);
  
  // Validate HTS code belongs to the same shop
  if (htsCode.shopId !== record.shopId) {
    throw new Error("HTS Code must belong to the same shop as the Delivered Product");
  }

  // Get the product details to calculate expected duty
  const product = await getProductDetails(record, api);
  
  // Extract origin and destination countries
  const { originCountry, destinationCountry, warnings } = await extractCountryData(record, api);
  
  // Check if HTS code is appropriate for this country pair
  const isValidForCountries = await validateHtsCodeForCountries(htsCode, originCountry, destinationCountry);
  
  // Calculate expected duty amount based on HTS code rate and product details
  const expectedDutyAmount = calculateExpectedDuty(htsCode, product);
  
  // Generate result data
  const validationData = {
    isValidForCountries,
    warnings: [...warnings],
    expectedDutyAmount
  };
  
  // If not valid for country pair and override not set, add to warnings
  if (!isValidForCountries && !params.overrideWarning) {
    validationData.warnings.push(`The HTS code ${htsCode.code} may not be appropriate for shipments from ${originCountry || "unknown origin"} to ${destinationCountry || "unknown destination"}`);
  }
  
  // If there are warnings but override is set, proceed anyway
  if (validationData.warnings.length > 0 && !params.overrideWarning) {
    return {
      record,
      validationData,
      message: "Assignment not completed due to warnings. Set overrideWarning to true to proceed anyway."
    };
  }
  
  // Store notes including any warnings
  if (validationData.warnings.length > 0) {
    const warningNotes = validationData.warnings.join("; ");
    record.notes = params.notes 
      ? `${params.notes}\nWarnings: ${warningNotes}` 
      : `Warnings: ${warningNotes}`;
  } else if (params.notes) {
    record.notes = params.notes;
  }
  
  // Mark as reviewed
  record.isReviewed = true;
  
  // Save the record with the applied changes
  await save(record);
  
  return {
    record,
    validationData,
    message: validationData.warnings.length > 0 
      ? "Assignment completed with warnings" 
      : "Assignment completed successfully"
  };
};

// Helper function to extract country data
async function extractCountryData(record, api) {
  const warnings = [];
  let originCountry = null;
  let destinationCountry = null;
  
  // Extract origin country from originLocation if available
  if (record.originLocationId) {
    const originLocation = await api.shopifyLocation.findOne(record.originLocationId, {
      select: { id: true, country: true, countryCode: true }
    });
    if (originLocation) {
      originCountry = originLocation.countryCode || originLocation.country;
    } else {
      warnings.push("Origin location not found");
    }
  }
  
  // If origin not found from location, try to get from fulfillment
  if (!originCountry && record.fulfillmentId) {
    const fulfillment = await api.shopifyFulfillment.findOne(record.fulfillmentId, {
      select: { id: true, originAddress: true, location: { country: true, countryCode: true } }
    });
    
    if (fulfillment?.location?.countryCode || fulfillment?.location?.country) {
      originCountry = fulfillment.location.countryCode || fulfillment.location.country;
    } else if (fulfillment?.originAddress?.country_code || fulfillment?.originAddress?.country) {
      originCountry = fulfillment.originAddress.country_code || fulfillment.originAddress.country;
    } else {
      warnings.push("Could not determine origin country from fulfillment");
    }
  }
  
  // Extract destination country from destinationAddress
  if (record.destinationAddress) {
    try {
      const address = typeof record.destinationAddress === 'string' 
        ? JSON.parse(record.destinationAddress)
        : record.destinationAddress;
        
      destinationCountry = address.country_code || address.country;
      if (!destinationCountry) {
        warnings.push("Destination country not found in address data");
      }
    } catch (error) {
      warnings.push("Error parsing destination address");
    }
  } else {
    warnings.push("Destination address not provided");
  }
  
  return { originCountry, destinationCountry, warnings };
}

// Helper function to validate if HTS code is appropriate for country pair
async function validateHtsCodeForCountries(htsCode, originCountry, destinationCountry) {
  // If we're missing country data, we can't validate properly
  if (!originCountry || !destinationCountry) {
    return false;
  }
  
  // In a real implementation, this would check against a database of valid HTS codes per country
  // For this implementation, we'll just check if countryOfOrigin field matches
  if (htsCode.countryOfOrigin && htsCode.countryOfOrigin !== originCountry) {
    return false;
  }
  
  return true;
}

// Helper function to get product details for duty calculation
async function getProductDetails(record, api) {
  // Get product details including price
  if (record.variantId) {
    return api.shopifyProductVariant.findOne(record.variantId, {
      select: { id: true, price: true, product: { id: true, title: true } }
    });
  } else if (record.productId) {
    return api.shopifyProduct.findOne(record.productId, {
      select: { id: true, title: true, variants: { edges: { node: { id: true, price: true } } } }
    });
  }
  
  return null;
}

// Helper function to calculate expected duty
function calculateExpectedDuty(htsCode, product) {
  if (!htsCode.tariffRate) {
    return null;
  }
  
  let productPrice = 0;
  
  if (product) {
    if (product.price) {
      productPrice = parseFloat(product.price);
    } else if (product.variants?.edges?.[0]?.node?.price) {
      productPrice = parseFloat(product.variants.edges[0].node.price);
    }
  }
  
  if (productPrice > 0) {
    return (productPrice * htsCode.tariffRate) / 100;
  }
  
  return null;
}

export const options: ActionOptions = {
  actionType: "update",
  returnType: true
};