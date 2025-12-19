import { ActionOptions } from "gadget-server";

export const params = {
  shopId: { type: "string" }
};

export const run: ActionRun = async ({ params, logger, api, connections }) => {
  const { shopId } = params;
  
  if (!shopId) {
    throw new Error("shopId is required");
  }
  
  logger.info(`Beginning to seed sample delivered products for shop ${shopId}`);
  
  // First, get the shop to ensure it exists
  const shop = await api.shopifyShop.findOne(shopId);
  if (!shop) {
    throw new Error(`Shop with ID ${shopId} not found`);
  }
  
  // Get available HTS codes for this shop
  const htsCodes = await api.htsCode.findMany({
    filter: {
      shopId: { equals: shopId },
      isActive: { equals: true }
    }
  });
  
  if (htsCodes.length === 0) {
    logger.warn("No HTS codes found for this shop. Please run seedSampleHTSCodes first.");
    return { success: false, message: "No HTS codes found. Please run seedSampleHTSCodes first." };
  }
  
  // Get shop's orders, products, and fulfillments for creating realistic data
  const [orders, products, fulfillments] = await Promise.all([
    api.shopifyOrder.findMany({
      filter: { shopId: { equals: shopId } },
      first: 20,
      select: {
        id: true,
        name: true,
        shippingAddress: true
      }
    }),
    api.shopifyProduct.findMany({
      filter: { shopId: { equals: shopId } },
      first: 20,
      select: {
        id: true,
        title: true,
        variants: {
          edges: {
            node: {
              id: true,
              title: true
            }
          }
        }
      }
    }),
    api.shopifyFulfillment.findMany({
      filter: { shopId: { equals: shopId } },
      first: 20,
      select: {
        id: true,
        trackingCompany: true,
        trackingNumbers: true,
        trackingUrls: true,
        location: {
          id: true,
          address1: true,
          city: true,
          country: true
        }
      }
    })
  ]);
  
  if (orders.length === 0 || products.length === 0 || fulfillments.length === 0) {
    logger.warn("Not enough shop data found to create sample delivered products");
    return { 
      success: false, 
      message: "Not enough shop data found. Please ensure your shop has orders, products, and fulfillments."
    };
  }
  
  // Countries for origin/destination pairs to create varied examples
  const countries = [
    "United States", "China", "Vietnam", "India", "Mexico", 
    "Canada", "Germany", "Japan", "South Korea", "United Kingdom"
  ];
  
  // Create sample delivered products (10-15 records)
  const createdProducts = [];
  const targetCount = Math.floor(Math.random() * 6) + 10; // Random between 10-15
  
  for (let i = 0; i < targetCount; i++) {
    try {
      // Randomly select data from shop's existing records
      const order = orders[Math.floor(Math.random() * orders.length)];
      const product = products[Math.floor(Math.random() * products.length)];
      const fulfillment = fulfillments[Math.floor(Math.random() * fulfillments.length)];
      const htsCode = htsCodes[Math.floor(Math.random() * htsCodes.length)];
      
      // Get a random variant if available
      let variant = null;
      let variantId = null;
      if (product.variants?.edges?.length > 0) {
        const randomVariantIndex = Math.floor(Math.random() * product.variants.edges.length);
        variant = product.variants.edges[randomVariantIndex].node;
        variantId = variant.id;
      }
      
      // Random dates for shipping and delivery (within the last 3 months)
      const now = new Date();
      const threeMonthsAgo = new Date(now.getTime() - (90 * 24 * 60 * 60 * 1000));
      const randomPastDate = new Date(
        threeMonthsAgo.getTime() + 
        Math.random() * (now.getTime() - threeMonthsAgo.getTime())
      );
      
      const shippedDate = new Date(randomPastDate);
      // Delivered date is 2-7 days after shipped date
      const deliveredDate = new Date(
        shippedDate.getTime() + ((Math.floor(Math.random() * 6) + 2) * 24 * 60 * 60 * 1000)
      );
      
      // Create random origin and destination countries
      const originCountry = fulfillment.location?.country || 
                           countries[Math.floor(Math.random() * countries.length)];
      
      const destinationCountry = order.shippingAddress?.country || 
                                countries[Math.floor(Math.random() * countries.length)];
      
      // Create destination address (use order's shipping address or generate one)
      const destinationAddress = order.shippingAddress || {
        address1: `${Math.floor(Math.random() * 1000) + 100} Main St`,
        city: ["New York", "Los Angeles", "Chicago", "Houston", "Phoenix"][Math.floor(Math.random() * 5)],
        country: destinationCountry,
        zip: `${Math.floor(Math.random() * 90000) + 10000}`
      };
      
      // Tariff amount calculations
      // Sometimes use correct tariff based on HTS code, sometimes use incorrect one to show savings potential
      const useCorrectTariff = Math.random() > 0.4; // 60% correct, 40% incorrect
      
      // Base product value between $50-$500
      const productValue = Math.floor(Math.random() * 450) + 50;
      
      // Correct tariff calculated based on the HTS code rate
      const correctTariffAmount = parseFloat((productValue * (htsCode.tariffRate / 100)).toFixed(2));
      
      // For incorrect tariffs, either overpay or underpay by 15-50%
      let incorrectTariffAmount;
      if (Math.random() > 0.5) {
        // Overpayment (15-50% more)
        incorrectTariffAmount = parseFloat((correctTariffAmount * (1 + (Math.random() * 0.35 + 0.15))).toFixed(2));
      } else {
        // Underpayment (15-50% less)
        incorrectTariffAmount = parseFloat((correctTariffAmount * (1 - (Math.random() * 0.35 + 0.15))).toFixed(2));
      }
      
      const tariffPaid = useCorrectTariff ? correctTariffAmount : incorrectTariffAmount;
      
      // Create customs declaration
      const customsDeclaration = {
        productValue: productValue,
        currency: "USD",
        description: product.title,
        countryOfOrigin: originCountry,
        harmonizedSystemCode: htsCode.code,
        weight: Math.floor(Math.random() * 10) + 1, // 1-10 kg
        quantity: Math.floor(Math.random() * 5) + 1 // 1-5 items
      };
      
      // Random status selection weighted toward delivered
      const statusOptions = ["pending", "in_transit", "delivered", "exception", "returned"];
      const statusWeights = [0.1, 0.2, 0.6, 0.05, 0.05]; // 60% delivered
      
      let randomStatusIndex = 0;
      const randomValue = Math.random();
      let cumulativeWeight = 0;
      
      for (let j = 0; j < statusWeights.length; j++) {
        cumulativeWeight += statusWeights[j];
        if (randomValue <= cumulativeWeight) {
          randomStatusIndex = j;
          break;
        }
      }
      
      const status = statusOptions[randomStatusIndex];
      
      // Create the delivered product
      const newDeliveredProduct = await api.deliveredProduct.create({
        shop: { _link: shopId },
        product: { _link: product.id },
        ...(variantId ? { variant: { _link: variantId } } : {}),
        order: { _link: order.id },
        fulfillment: { _link: fulfillment.id },
        ...(fulfillment.location ? { originLocation: { _link: fulfillment.location.id } } : {}),
        destinationAddress: destinationAddress,
        trackingNumber: (fulfillment.trackingNumbers && fulfillment.trackingNumbers[0]) || `TRK${Math.floor(Math.random() * 1000000)}`,
        trackingCompany: fulfillment.trackingCompany || ["FedEx", "UPS", "DHL", "USPS"][Math.floor(Math.random() * 4)],
        trackingUrl: (fulfillment.trackingUrls && fulfillment.trackingUrls[0]) || `https://tracking.example.com/${Math.floor(Math.random() * 1000000)}`,
        shippedDate: shippedDate,
        deliveredDate: status === "delivered" ? deliveredDate : null,
        htsCode: { _link: htsCode.id },
        tariffPaid: tariffPaid,
        customsDeclaration: customsDeclaration,
        notes: useCorrectTariff ? 
          "Tariff correctly calculated based on HTS code" : 
          "Potential tariff miscalculation - may require review",
        status: status,
        isReviewed: status === "delivered" && Math.random() > 0.7 // 30% of delivered products are reviewed
      });
      
      createdProducts.push({
        id: newDeliveredProduct.id,
        productTitle: product.title,
        htsCode: htsCode.code,
        tariffPaid: tariffPaid,
        correctTariffAmount: correctTariffAmount,
        incorrectTariffAmount: incorrectTariffAmount,
        isCorrectTariff: useCorrectTariff,
        potentialSavings: useCorrectTariff ? 0 : Math.abs(correctTariffAmount - tariffPaid).toFixed(2),
        originCountry,
        destinationCountry,
        status
      });
      
    } catch (error) {
      logger.error(`Error creating sample delivered product #${i+1}:`, error);
    }
  }
  
  logger.info(`Successfully created ${createdProducts.length} sample delivered products`);
  
  return {
    success: true,
    createdCount: createdProducts.length,
    createdProducts: createdProducts,
    message: `Successfully created ${createdProducts.length} sample delivered products with various tariff scenarios.`
  };
};

export const options: ActionOptions = {
  triggers: { api: true }
};