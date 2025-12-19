import { ActionOptions } from "gadget-server";

export const params = {
  shopId: { type: "string" }
};

export const run: ActionRun = async ({ params, logger, api, connections }) => {
  const { shopId } = params;
  
  if (!shopId) {
    throw new Error("Shop ID is required");
  }

  logger.info(`Seeding HTS codes for shop ID: ${shopId}`);
  
  // Define sample HTS codes with realistic data
  const htsCodes = [
    // Electronics
    { code: "8517.12", description: "Mobile Phones", category: "Electronics", countryOfOrigin: "China", tariffRate: 0.00, notes: "Duty-free under most-favored-nation agreement" },
    { code: "8471.30", description: "Laptops and Tablets", category: "Electronics", countryOfOrigin: "Vietnam", tariffRate: 0.00, notes: "Portable automatic data processing machines" },
    { code: "8528.72", description: "Television Sets", category: "Electronics", countryOfOrigin: "Mexico", tariffRate: 3.90, notes: "Color reception apparatus" },
    { code: "8518.30", description: "Headphones and Earphones", category: "Electronics", countryOfOrigin: "Malaysia", tariffRate: 4.90, notes: "Includes wireless models" },
    
    // Apparel
    { code: "6110.20", description: "Cotton Sweaters", category: "Apparel", countryOfOrigin: "Bangladesh", tariffRate: 16.50, notes: "Pullovers, cardigans, and similar articles" },
    { code: "6203.42", description: "Men's Cotton Pants", category: "Apparel", countryOfOrigin: "India", tariffRate: 16.60, notes: "Trousers, bib and brace overalls, and shorts" },
    { code: "6104.63", description: "Women's Synthetic Pants", category: "Apparel", countryOfOrigin: "Indonesia", tariffRate: 28.20, notes: "High tariff due to textile category" },
    { code: "6403.19", description: "Athletic Footwear", category: "Apparel", countryOfOrigin: "Vietnam", tariffRate: 8.50, notes: "Sports footwear with leather uppers" },
    
    // Food and Beverages
    { code: "2204.21", description: "Wine in Bottles", category: "Food & Beverage", countryOfOrigin: "France", tariffRate: 6.30, notes: "In containers of 2 liters or less" },
    { code: "1806.90", description: "Chocolate Products", category: "Food & Beverage", countryOfOrigin: "Belgium", tariffRate: 5.60, notes: "Other chocolate confectionery" },
    { code: "0901.21", description: "Roasted Coffee", category: "Food & Beverage", countryOfOrigin: "Colombia", tariffRate: 0.00, notes: "Not decaffeinated" },
    { code: "2208.30", description: "Whiskey", category: "Food & Beverage", countryOfOrigin: "Scotland", tariffRate: 0.00, notes: "Free trade agreement benefit" },
    
    // Furniture
    { code: "9401.61", description: "Upholstered Chairs", category: "Furniture", countryOfOrigin: "Italy", tariffRate: 0.00, notes: "With wooden frames" },
    { code: "9403.50", description: "Bedroom Furniture", category: "Furniture", countryOfOrigin: "China", tariffRate: 0.00, notes: "Wooden furniture for bedrooms" },
    
    // Toys and Games
    { code: "9503.00", description: "Toys and Models", category: "Toys & Games", countryOfOrigin: "China", tariffRate: 0.00, notes: "Including puzzles and reduced-size models" },
    { code: "9504.50", description: "Video Game Consoles", category: "Toys & Games", countryOfOrigin: "Japan", tariffRate: 0.00, notes: "Free under Information Technology Agreement" },
    
    // Automotive
    { code: "8703.23", description: "Passenger Vehicles", category: "Automotive", countryOfOrigin: "Germany", tariffRate: 2.50, notes: "Of a cylinder capacity exceeding 1,500 cc but not exceeding 3,000 cc" },
    { code: "8708.29", description: "Auto Body Parts", category: "Automotive", countryOfOrigin: "Mexico", tariffRate: 2.50, notes: "Other parts and accessories of bodies" },
    
    // Chemicals
    { code: "2933.59", description: "Pharmaceuticals", category: "Chemicals", countryOfOrigin: "Switzerland", tariffRate: 6.50, notes: "Compounds containing a pyrimidine ring" },
    { code: "3304.99", description: "Beauty Products", category: "Chemicals", countryOfOrigin: "France", tariffRate: 0.00, notes: "Other beauty or make-up preparations" }
  ];
  
  // Create HTS codes in the database
  const createdCodes = [];
  
  for (const htsCode of htsCodes) {
    try {
      const createdHtsCode = await api.htsCode.create({
        ...htsCode,
        shop: {
          _link: shopId
        },
        isActive: true,
        effectiveDate: new Date()
      });
      
      createdCodes.push({
        id: createdHtsCode.id,
        code: createdHtsCode.code,
        description: createdHtsCode.description,
        category: createdHtsCode.category,
        tariffRate: createdHtsCode.tariffRate
      });
      
      logger.info(`Created HTS code: ${htsCode.code} - ${htsCode.description}`);
    } catch (error) {
      logger.error(`Failed to create HTS code ${htsCode.code}: ${error.message}`);
    }
  }
  
  // Return a summary of created codes
  return {
    success: true,
    message: `Successfully created ${createdCodes.length} HTS codes`,
    totalCreated: createdCodes.length,
    categoryCounts: createdCodes.reduce((acc, code) => {
      const category = code.category || "Uncategorized";
      acc[category] = (acc[category] || 0) + 1;
      return acc;
    }, {}),
    createdCodes
  };
};

export const options: ActionOptions = {
  triggers: { api: true }
};