import { ActionOptions } from "gadget-server";

export const params = {
  shopId: { type: "string" },
  daysBack: { type: "number" },
  includeAll: { type: "boolean" }
};

export const run: ActionRun = async ({ params, logger, api, connections }) => {
  const { shopId, daysBack = 30, includeAll = false } = params;
  
  if (!shopId) {
    throw new Error("shopId parameter is required");
  }

  // Calculate the date range to look for fulfillments
  const startDate = new Date();
  startDate.setDate(startDate.getDate() - daysBack);
  
  logger.info(`Syncing delivered products for shop ${shopId} from ${startDate.toISOString()}`);

  // Query fulfillments within the date range for the specified shop
  const fulfillments = await api.shopifyFulfillment.findMany({
    filter: {
      shopId: { equals: shopId },
      shopifyCreatedAt: { greaterThanOrEqual: startDate.toISOString() },
      // If includeAll is false, only look at delivered fulfillments
      ...(includeAll ? {} : { status: { equals: "delivered" } })
    },
    select: {
      id: true,
      name: true,
      status: true,
      trackingCompany: true,
      trackingNumbers: true,
      trackingUrls: true,
      deliveredAt: true,
      shopifyCreatedAt: true,
      originAddress: true,
      locationId: true,
      location: {
        id: true,
        name: true,
        address1: true,
        city: true,
        province: true,
        country: true,
        zipCode: true
      },
      order: {
        id: true,
        name: true,
        shippingAddress: true,
        lineItems: {
          edges: {
            node: {
              id: true,
              title: true,
              quantity: true,
              product: {
                id: true,
                title: true
              },
              variant: {
                id: true,
                title: true,
                sku: true
              }
            }
          }
        }
      },
      fulfillmentEvents: {
        edges: {
          node: {
            id: true,
            status: true,
            happenedAt: true
          }
        }
      }
    }
  });

  logger.info(`Found ${fulfillments.length} fulfillments to process`);

  const summary = {
    totalFulfillments: fulfillments.length,
    processedFulfillments: 0,
    createdProducts: 0,
    updatedProducts: 0,
    failedFulfillments: [] as { fulfillmentId: string; reason: string }[],
    errors: [] as string[]
  };

  // Process each fulfillment
  for (const fulfillment of fulfillments) {
    try {
      if (!fulfillment.order) {
        summary.failedFulfillments.push({
          fulfillmentId: fulfillment.id,
          reason: "Missing associated order"
        });
        continue;
      }

      // Get delivery date from fulfillment events if available
      let deliveredDate = fulfillment.deliveredAt;
      if (!deliveredDate && fulfillment.fulfillmentEvents.edges.length > 0) {
        const deliveryEvent = fulfillment.fulfillmentEvents.edges.find(
          edge => edge.node.status === "delivered"
        );
        if (deliveryEvent) {
          deliveredDate = deliveryEvent.node.happenedAt;
        }
      }

      // Calculate status based on fulfillment status
      let status = "pending";
      switch (fulfillment.status) {
        case "delivered":
          status = "delivered";
          break;
        case "in_transit":
          status = "in_transit";
          break;
        case "failure":
        case "cancelled":
          status = "exception";
          break;
        case "success":
          status = deliveredDate ? "delivered" : "in_transit";
          break;
        default:
          status = "pending";
      }
      
      // Format destination address
      const destinationAddress = fulfillment.order.shippingAddress || null;
      
      // Process each line item in the order
      if (fulfillment.order.lineItems?.edges.length > 0) {
        for (const edge of fulfillment.order.lineItems.edges) {
          const lineItem = edge.node;
          
          if (!lineItem.product) {
            logger.warn(`Line item ${lineItem.id} has no associated product, skipping`);
            continue;
          }
          
          // Look for existing delivered product record
          const existingProducts = await api.deliveredProduct.findMany({
            filter: {
              AND: [
                { fulfillmentId: { equals: fulfillment.id } },
                { productId: { equals: lineItem.product.id } },
                { orderId: { equals: fulfillment.order.id } }
              ]
            }
          });
          
          const productData: any = {
            shop: { _link: shopId },
            fulfillment: { _link: fulfillment.id },
            order: { _link: fulfillment.order.id },
            product: { _link: lineItem.product.id },
            variant: lineItem.variant ? { _link: lineItem.variant.id } : undefined,
            status,
            shippedDate: fulfillment.shopifyCreatedAt,
            deliveredDate,
            trackingCompany: fulfillment.trackingCompany,
            trackingNumber: Array.isArray(fulfillment.trackingNumbers) && fulfillment.trackingNumbers.length > 0 
              ? fulfillment.trackingNumbers[0] 
              : null,
            trackingUrl: Array.isArray(fulfillment.trackingUrls) && fulfillment.trackingUrls.length > 0 
              ? fulfillment.trackingUrls[0] 
              : null,
            destinationAddress: JSON.stringify(destinationAddress),
            originLocation: fulfillment.location ? { _link: fulfillment.location.id } : undefined,
            customsDeclaration: null,
            isReviewed: false,
            fulfillmentEvent: fulfillment.fulfillmentEvents.edges.length > 0 
              ? { _link: fulfillment.fulfillmentEvents.edges[0].node.id } 
              : undefined,
            // Default HTS code required - needs to be set to a valid HTS code
            htsCode: undefined
          };

          // Find an HTS code to link
          // Since this field is required, we need to find at least one HTS code
          const htsCodes = await api.htsCode.findMany({
            filter: { 
              shopId: { equals: shopId },
              isActive: { equals: true }
            },
            first: 1
          });
          
          if (htsCodes.length > 0) {
            productData.htsCode = { _link: htsCodes[0].id };
            
            if (existingProducts.length > 0) {
              // Update existing record
              await api.deliveredProduct.update(existingProducts[0].id, productData);
              summary.updatedProducts++;
            } else {
              // Create new record
              await api.deliveredProduct.create(productData);
              summary.createdProducts++;
            }
          } else {
            // We can't create a deliveredProduct without an HTS code
            const errorMsg = `Cannot create deliveredProduct for product ${lineItem.product.id} - no active HTS code found for shop`;
            logger.error(errorMsg);
            summary.errors.push(errorMsg);
          }
        }
      } else {
        logger.warn(`Fulfillment ${fulfillment.id} has no line items, skipping`);
        summary.failedFulfillments.push({
          fulfillmentId: fulfillment.id,
          reason: "No line items found"
        });
        continue;
      }
      
      summary.processedFulfillments++;
    } catch (error: any) {
      logger.error(`Error processing fulfillment ${fulfillment.id}: ${error.message}`);
      summary.failedFulfillments.push({
        fulfillmentId: fulfillment.id,
        reason: error.message
      });
      summary.errors.push(error.message);
    }
  }
  
  logger.info(`Sync complete. Processed ${summary.processedFulfillments} fulfillments. Created ${summary.createdProducts} products. Updated ${summary.updatedProducts} products.`);
  
  return summary;
};

export const options: ActionOptions = {
  triggers: { api: true }
};
