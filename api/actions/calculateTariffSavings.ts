import { ActionOptions } from "gadget-server";

/**
 * Calculates potential duty savings by comparing actual paid duties against
 * what should have been paid based on correct HTS codes for country pairs.
 */
export const run: ActionRun = async ({ params, logger, api, connections }) => {
  const { shopId, dateFrom, dateTo, includeUnreviewed = false } = params;
  
  // Build filter for delivered products query
  const filter: any = {
    shopId: { equals: shopId }
  };
  
  // Add date filters if provided
  if (dateFrom) {
    filter.deliveredDate = filter.deliveredDate || {};
    filter.deliveredDate.greaterThanOrEqual = dateFrom;
  }
  
  if (dateTo) {
    filter.deliveredDate = filter.deliveredDate || {};
    filter.deliveredDate.lessThanOrEqual = dateTo;
  }
  
  // Add reviewed filter if not including unreviewed products
  if (!includeUnreviewed) {
    filter.isReviewed = { equals: true };
  }
  
  // Query delivered products with all the data needed for analysis
  const deliveredProducts = await api.deliveredProduct.findMany({
    filter,
    select: {
      id: true,
      productId: true,
      product: { title: true },
      variant: {
        price: true,
        title: true
      },
      tariffPaid: true,
      htsCode: { 
        id: true,
        code: true, 
        tariffRate: true, 
        description: true,
        countryOfOrigin: true
      },
      orderId: true,
      order: { 
        name: true,
        totalPrice: true,
        currency: true
      },
      originLocation: {
        id: true,
        countryCode: true,
        country: true
      },
      destinationAddress: true,
      fulfillment: {
        originAddress: true
      },
      customsDeclaration: true,
      status: true
    }
  });
  
  logger.info(`Found ${deliveredProducts.length} delivered products for analysis`);
  
  // Calculate totals and savings
  let totalTariffsPaid = 0;
  let totalPotentialSavings = 0;
  const productsWithIncorrectDuty = [];
  let productsAnalyzed = 0;
  
  for (const product of deliveredProducts) {
    // Skip products without tariff paid data
    if (typeof product.tariffPaid !== 'number') continue;
    
    productsAnalyzed++;
    totalTariffsPaid += product.tariffPaid;
    
    // Extract origin and destination countries
    const originCountry = getOriginCountry(product);
    const destinationCountry = getDestinationCountry(product);
    
    // Get product price from variant or customs declaration or order
    const productPrice = getProductPrice(product);
    
    if (!originCountry || !destinationCountry || !productPrice) {
      logger.info(`Skipping product ${product.id} due to missing country or price information`);
      continue;
    }
    
    // Calculate correct duty based on HTS code, if available
    if (product.htsCode && typeof product.htsCode.tariffRate === 'number') {
      // Check if HTS code is valid for this country pair
      const isValidHts = isHtsCodeValidForCountries(product.htsCode, originCountry, destinationCountry);
      
      // Calculate what the duty should be based on product price and HTS rate
      const correctDuty = calculateCorrectDuty(productPrice, product.htsCode.tariffRate, isValidHts);
      
      // If actual duty paid is higher than calculated correct duty, there's potential savings
      const potentialSavings = Math.max(0, product.tariffPaid - correctDuty);
      
      if (potentialSavings > 0 || !isValidHts) {
        totalPotentialSavings += potentialSavings;
        
        // Add to products with incorrect duty
        productsWithIncorrectDuty.push({
          id: product.id,
          productId: product.productId,
          productName: product.product?.title || 'Unknown Product',
          variantName: product.variant?.title,
          orderName: product.order?.name || 'Unknown Order',
          originCountry,
          destinationCountry,
          productPrice: Number(productPrice.toFixed(2)),
          dutyPaid: Number(product.tariffPaid.toFixed(2)),
          correctDuty: Number(correctDuty.toFixed(2)),
          htsCode: product.htsCode.code,
          htsDescription: product.htsCode.description,
          htsTariffRate: product.htsCode.tariffRate,
          isValidHts,
          potentialSavings: Number(potentialSavings.toFixed(2)),
          status: product.status
        });
      }
    }
  }
  
  // Sort products with incorrect duty to get highest savings first
  productsWithIncorrectDuty.sort((a, b) => b.potentialSavings - a.potentialSavings);
  
  // Create summary object for easy access to key metrics
  const summary = {
    totalDuties: Number(totalTariffsPaid.toFixed(2)),
    potentialSavings: Number(totalPotentialSavings.toFixed(2)),
    productsAnalyzed,
    productsWithIssues: productsWithIncorrectDuty.length,
    savingsPercentage: productsAnalyzed > 0 
      ? Number(((totalPotentialSavings / totalTariffsPaid) * 100).toFixed(2)) 
      : 0
  };
  
  // Return data in the structure expected by the frontend
  return {
    summary,
    products: productsWithIncorrectDuty
  };
};

/**
 * Extracts the origin country from the product data.
 * Tries various sources in order of preference.
 */
function getOriginCountry(product: any): string | null {
  // First try originLocation
  if (product.originLocation?.country) {
    return product.originLocation.country;
  }
  
  if (product.originLocation?.countryCode) {
    return product.originLocation.countryCode;
  }
  
  // Then try fulfillment.originAddress
  if (product.fulfillment?.originAddress?.country) {
    return product.fulfillment.originAddress.country;
  }
  
  // Then try HTS code's countryOfOrigin
  if (product.htsCode?.countryOfOrigin) {
    return product.htsCode.countryOfOrigin;
  }
  
  // Finally try customs declaration
  if (product.customsDeclaration?.countryOfOrigin) {
    return product.customsDeclaration.countryOfOrigin;
  }
  
  return null;
}

/**
 * Extracts the destination country from the product data.
 * Tries various sources in order of preference.
 */
function getDestinationCountry(product: any): string | null {
  // First try destinationAddress
  if (typeof product.destinationAddress === 'object') {
    if (product.destinationAddress?.country) {
      return product.destinationAddress.country;
    }
    if (product.destinationAddress?.countryCode) {
      return product.destinationAddress.countryCode;
    }
  }
  
  // Then try customs declaration
  if (product.customsDeclaration?.destinationCountry) {
    return product.customsDeclaration.destinationCountry;
  }
  
  return null;
}

/**
 * Extracts the product price from various possible sources.
 */
function getProductPrice(product: any): number | null {
  // First try variant price
  if (product.variant?.price) {
    return parseFloat(product.variant.price);
  }
  
  // Then try customs declaration
  if (product.customsDeclaration?.declaredValue) {
    return parseFloat(product.customsDeclaration.declaredValue);
  }
  
  // Finally, if we have order's total price and it only has one product, use that
  if (product.order?.totalPrice) {
    return parseFloat(product.order.totalPrice);
  }
  
  return null;
}

/**
 * Validates if the HTS code is applicable for the given country pair.
 */
function isHtsCodeValidForCountries(htsCode: any, originCountry: string, destinationCountry: string): boolean {
  // Basic validation: check if HTS code's country of origin matches the origin country
  if (htsCode.countryOfOrigin && htsCode.countryOfOrigin !== originCountry) {
    return false;
  }
  
  // More complex validation could be implemented here based on trade agreements
  // between the specific country pairs, product categories, etc.
  
  return true;
}

/**
 * Calculates the correct duty based on product price and HTS tariff rate.
 */
function calculateCorrectDuty(productPrice: number, tariffRate: number, isValidHts: boolean): number {
  // If the HTS code is not valid for this country pair, we can't calculate the correct duty
  if (!isValidHts) {
    return 0; // or some default value indicating incorrect HTS code
  }
  
  // Calculate duty as percentage of product price
  return (productPrice * tariffRate) / 100;
}

export const params = {
  shopId: { type: "string" },
  dateFrom: { type: "string" },
  dateTo: { type: "string" },
  includeUnreviewed: { type: "boolean" }
};

export const options: ActionOptions = {
  triggers: { api: true }
};