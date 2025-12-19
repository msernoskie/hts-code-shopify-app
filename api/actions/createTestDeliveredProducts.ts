import { ActionOptions, assert } from "gadget-server";

export const run: ActionRun = async ({ params, logger, api }) => {
  const { shopId } = params;
  
  // Check if the shop exists
  const shop = await api.shopifyShop.findOne(assert(shopId, "shopId is required"));
  logger.info(`Creating test data for shop: ${shop.name} (${shopId})`);
  
  // Check for existing HTS codes
  const existingHtsCodes = await api.htsCode.findMany({
    filter: { shopId: { equals: shopId } },
    first: 5,
  });
  
  let htsCodes: any[] = existingHtsCodes;
  
  // Create sample HTS codes if none exist
  if (existingHtsCodes.length === 0) {
    logger.info("No existing HTS codes found. Creating sample HTS codes...");
    
    const sampleHtsCodes = [
      {
        code: "6104.63.2011",
        description: "Women's synthetic fiber trousers",
        tariffRate: 28.2,
        countryOfOrigin: "China",
        category: "Apparel",
        isActive: true,
        shop: { _link: shopId },
      },
      {
        code: "8517.13.0000",
        description: "Smartphones",
        tariffRate: 0,
        countryOfOrigin: "Vietnam",
        category: "Electronics",
        isActive: true,
        shop: { _link: shopId },
      },
      {
        code: "4202.22.1500",
        description: "Handbags with outer surface of leather",
        tariffRate: 8.4,
        countryOfOrigin: "Italy",
        category: "Accessories",
        isActive: true,
        shop: { _link: shopId },
      },
      {
        code: "9503.00.0073",
        description: "Toys representing animals",
        tariffRate: 0,
        countryOfOrigin: "Mexico",
        category: "Toys",
        isActive: true,
        shop: { _link: shopId },
      },
      {
        code: "6402.99.3165",
        description: "Footwear with outer soles of rubber or plastics",
        tariffRate: 12.5,
        countryOfOrigin: "Indonesia",
        category: "Footwear",
        isActive: true,
        shop: { _link: shopId },
      },
    ];
    
    htsCodes = [];
    for (const htsCodeData of sampleHtsCodes) {
      const htsCode = await api.htsCode.create(htsCodeData);
      htsCodes.push(htsCode);
    }
    
    logger.info(`Created ${htsCodes.length} sample HTS codes`);
  }
  
  // Create dummy IDs for required relationships
  // These IDs will be used for foreign keys but don't need to correspond to real entities
  // since this is test data
  const dummyProductIds = Array.from({ length: 10 }, (_, i) => `dummy-product-${i}`);
  const dummyOrderIds = Array.from({ length: 5 }, (_, i) => `dummy-order-${i}`);
  const dummyFulfillmentIds = Array.from({ length: 5 }, (_, i) => `dummy-fulfillment-${i}`);
  const dummyVariantIds = Array.from({ length: 10 }, (_, i) => `dummy-variant-${i}`);
  const dummyLocationIds = Array.from({ length: 3 }, (_, i) => `dummy-location-${i}`);
  
  // Sample tracking companies
  const trackingCompanies = ["FedEx", "UPS", "DHL", "USPS", "Canada Post"];
  
  // Sample statuses with weights to make some more common than others
  const statuses = [
    "delivered", "delivered", "delivered", "delivered", 
    "in_transit", "in_transit", "in_transit",
    "pending", "pending",
    "exception"
  ];
  
  // Create delivered products
  const deliveredProducts: any[] = [];
  const now = new Date();
  
  // Function to get random date within the last 60 days
  const getRandomPastDate = (maxDaysAgo = 60) => {
    const daysAgo = Math.floor(Math.random() * maxDaysAgo);
    const date = new Date(now);
    date.setDate(date.getDate() - daysAgo);
    return date;
  };
  
  // Function to get a random future date within the next 7 days
  const getRandomFutureDate = (maxDaysAhead = 7) => {
    const daysAhead = Math.floor(Math.random() * maxDaysAhead);
    const date = new Date(now);
    date.setDate(date.getDate() + daysAhead);
    return date;
  };
  
  for (let i = 0; i < 10; i++) {
    const htsCode = htsCodes[Math.floor(Math.random() * htsCodes.length)];
    const status = statuses[Math.floor(Math.random() * statuses.length)];
    
    // Generate dates appropriate to the status
    let shippedDate = null;
    let deliveredDate = null;
    
    if (status === "in_transit" || status === "delivered" || status === "exception") {
      // If it's in transit or delivered, it must have been shipped
      shippedDate = getRandomPastDate(30);
    }
    
    if (status === "delivered") {
      // If it's delivered, it must have been delivered after being shipped
      if (shippedDate) {
        const minDeliveryDate = new Date(shippedDate);
        minDeliveryDate.setDate(minDeliveryDate.getDate() + 1);
        deliveredDate = new Date(minDeliveryDate);
        const daysToAdd = Math.floor(Math.random() * 10) + 1;
        deliveredDate.setDate(deliveredDate.getDate() + daysToAdd);
        
        if (deliveredDate > now) {
          deliveredDate = now;
        }
      }
    }
    
    // Calculate tariff paid - intentionally create some incorrect calculations
    // by using a multiplier that's wrong sometimes
    const correctTariffRate = htsCode.tariffRate || 0;
    const productValue = Math.round(Math.random() * 500) + 50; // Random product value between $50-$550
    
    // Intentionally miscalculate some tariffs to demonstrate rebate functionality
    // Approximately 30% of records will have incorrect tariff calculations
    const shouldMiscalculate = i % 3 === 0;
    const tariffMultiplier = shouldMiscalculate 
      ? (Math.random() > 0.5 ? 1.5 : 0.5) * correctTariffRate / 100 
      : correctTariffRate / 100;
    
    const tariffPaid = shouldMiscalculate 
      ? Math.round((productValue * tariffMultiplier) * 100) / 100
      : Math.round((productValue * (correctTariffRate / 100)) * 100) / 100;
    
    // Generate sample destination address
    const destinationAddress = {
      name: "Test Customer",
      address1: `${Math.floor(Math.random() * 9999) + 1} Main Street`,
      city: ["New York", "Los Angeles", "Chicago", "Houston", "Phoenix"][Math.floor(Math.random() * 5)],
      province: ["NY", "CA", "IL", "TX", "AZ"][Math.floor(Math.random() * 5)],
      zip: `${Math.floor(Math.random() * 90000) + 10000}`,
      country: "United States",
      countryCode: "US"
    };
    
    // Create a customs declaration for some products
    const customsDeclaration = Math.random() > 0.3 ? {
      productValue: productValue,
      currency: "USD",
      countryOfOrigin: htsCode.countryOfOrigin || "Unknown",
      description: `Sample ${htsCode.description}`,
      weight: Math.floor(Math.random() * 5) + 0.5,
      weightUnit: "kg"
    } : null;
    
    const trackingCompany = trackingCompanies[Math.floor(Math.random() * trackingCompanies.length)];
    const trackingNumber = `${trackingCompany.substring(0, 2).toUpperCase()}${Math.floor(Math.random() * 10000000000)}`;
    
    // Create the delivered product record
    const deliveredProduct = await api.deliveredProduct.create({
      shop: { _link: shopId },
      product: { _link: dummyProductIds[Math.floor(Math.random() * dummyProductIds.length)] },
      variant: { _link: dummyVariantIds[Math.floor(Math.random() * dummyVariantIds.length)] },
      order: { _link: dummyOrderIds[Math.floor(Math.random() * dummyOrderIds.length)] },
      fulfillment: { _link: dummyFulfillmentIds[Math.floor(Math.random() * dummyFulfillmentIds.length)] },
      originLocation: Math.random() > 0.5 ? { _link: dummyLocationIds[Math.floor(Math.random() * dummyLocationIds.length)] } : null,
      htsCode: { _link: htsCode.id },
      status,
      shippedDate,
      deliveredDate,
      tariffPaid,
      destinationAddress,
      customsDeclaration,
      trackingCompany,
      trackingNumber,
      trackingUrl: trackingNumber ? `https://track.${trackingCompany.toLowerCase().replace(/\s+/g, '')}.com/${trackingNumber}` : null,
      notes: shouldMiscalculate ? 
        `This record has an incorrect tariff calculation. Should be based on ${correctTariffRate}% of $${productValue}.` : 
        `Standard import with ${correctTariffRate}% tariff rate applied.`,
      isReviewed: status === "delivered" && Math.random() > 0.5
    });
    
    deliveredProducts.push(deliveredProduct);
  }
  
  logger.info(`Successfully created ${deliveredProducts.length} test delivered products for shop ${shopId}`);
  return {
    htsCodes: htsCodes.length,
    deliveredProducts: deliveredProducts.length,
    message: `Successfully created ${deliveredProducts.length} test delivered products.`
  };
};

export const params = {
  shopId: { type: "string" }
};

export const options: ActionOptions = {
  returnType: true,
};