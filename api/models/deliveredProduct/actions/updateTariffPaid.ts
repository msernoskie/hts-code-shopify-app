import { applyParams, save, ActionOptions, assert } from "gadget-server";
import { preventCrossShopDataAccess } from "gadget-server/shopify";

export const run: ActionRun = async ({ params, record, logger, api }) => {
  // Apply the parameters to the record
  applyParams(params, record);
  
  // Ensure proper tenancy (that the current user can modify this record)
  await preventCrossShopDataAccess(params, record);
  
  // Initialize result information
  let expectedTariff = null;
  let tariffDifference = null;
  let isExpectedAmount = true;
  let comparison = null;
  
  // If there's an HTS code assigned, calculate the expected tariff
  if (record.htsCodeId) {
    // Get the HTS code details to retrieve the tariff rate
    const htsCode = await api.htsCode.findOne(record.htsCodeId, {
      select: {
        code: true,
        tariffRate: true,
        description: true
      }
    });
    
    // Get the associated order line item to get product price
    if (record.productId) {
      try {
        // Find the order line item that matches the product
        const orderLineItem = await api.shopifyOrderLineItem.findFirst({
          filter: {
            orderId: { equals: record.orderId },
            productId: { equals: record.productId }
          },
          select: {
            price: true,
            quantity: true,
            priceSet: true
          }
        });
        
        if (orderLineItem) {
          // Calculate expected tariff based on price and tariff rate
          const productPrice = parseFloat(orderLineItem.price || "0");
          const quantity = orderLineItem.quantity || 1;
          const totalPrice = productPrice * quantity;
          
          // Calculate expected tariff (price * tariff rate)
          expectedTariff = totalPrice * (htsCode.tariffRate / 100);
          
          // Round to 2 decimal places for comparison
          expectedTariff = Math.round(expectedTariff * 100) / 100;
          
          // Compare with user entered tariff
          if (params.tariffPaid !== undefined) {
            tariffDifference = params.tariffPaid - expectedTariff;
            
            // Define "significant difference" as more than 5% or $1, whichever is greater
            const significanceThreshold = Math.max(1, expectedTariff * 0.05);
            isExpectedAmount = Math.abs(tariffDifference) <= significanceThreshold;
            
            // Add note about discrepancy if significant
            if (!isExpectedAmount) {
              const existingNotes = record.notes ? record.notes + "\n" : "";
              const discrepancyNote = `Tariff discrepancy detected: Expected $${expectedTariff.toFixed(2)} based on HTS code ${htsCode.code} (${htsCode.tariffRate}%), but entered $${params.tariffPaid.toFixed(2)}. Difference: $${tariffDifference.toFixed(2)}`;
              
              // Add user's reason if provided
              const reasonNote = params.reason ? `\nReason provided: ${params.reason}` : "";
              
              record.notes = existingNotes + discrepancyNote + reasonNote;
              
              logger.info("Tariff discrepancy detected", {
                productId: record.productId,
                expectedTariff,
                enteredTariff: params.tariffPaid,
                difference: tariffDifference,
                reason: params.reason
              });
            }
          }
        }
      } catch (error) {
        logger.error("Error retrieving order line item data", { error, productId: record.productId });
      }
    }
  }
  
  // Update the tariffPaid field if provided
  if (params.tariffPaid !== undefined) {
    record.tariffPaid = params.tariffPaid;
  }
  
  // Update notes if explicitly provided (not just from discrepancy detection)
  if (params.notes !== undefined) {
    record.notes = params.notes;
  }
  
  // Prepare comparison result to return
  comparison = {
    enteredAmount: params.tariffPaid,
    expectedAmount: expectedTariff,
    difference: tariffDifference,
    isExpectedAmount
  };
  
  // Save the updated record to the database
  await save(record);
  
  // Return enhanced information
  return {
    record,
    tariffComparison: comparison
  };
};

export const options: ActionOptions = {
  actionType: "update",
  return: "return"
};

export const params = {
  id: { type: "string" },
  tariffPaid: { type: "number" },
  notes: { type: "string" },
  reason: { type: "string" }
};