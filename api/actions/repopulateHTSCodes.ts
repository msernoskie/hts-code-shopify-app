import { ActionOptions } from "gadget-server";

export const params = {
  shopId: { type: "string" }
};

export const run: ActionRun = async ({ params, logger, api, connections }) => {
  const { shopId } = params;
  
  // Check if there are existing HTS codes for this shop
  const existingCodes = await api.htsCode.findMany({
    filter: {
      shopId: { equals: shopId }
    }
  });

  if (existingCodes.length > 0) {
    logger.info(`Found ${existingCodes.length} existing HTS codes for shop ${shopId}. Skipping population.`);
    return {
      success: true,
      message: `${existingCodes.length} HTS codes already exist for this shop. No new codes added.`,
      codesCount: existingCodes.length
    };
  }

  // Define HTS codes by category
  const htsCodes = [
    // Electronics
    {
      category: "Electronics",
      code: "8517.12.0050",
      description: "Mobile phones (smartphones)",
      countryOfOrigin: "China",
      tariffRate: 0.0,
      notes: "Most-favored-nation duty-free"
    },
    {
      category: "Electronics",
      code: "8471.30.0100",
      description: "Portable computers weighing not more than 10 kg",
      countryOfOrigin: "Malaysia",
      tariffRate: 0.0,
      notes: "Includes laptops, notebooks and tablets"
    },
    {
      category: "Electronics",
      code: "8528.72.6400",
      description: "Color television reception apparatus",
      countryOfOrigin: "South Korea",
      tariffRate: 3.9,
      notes: "LCD/LED televisions"
    },
    
    // Apparel
    {
      category: "Apparel",
      code: "6110.20.2030",
      description: "Men's or boys' cotton sweaters",
      countryOfOrigin: "Vietnam",
      tariffRate: 16.5,
      notes: "Not containing 36% or more of flax fibers"
    },
    {
      category: "Apparel",
      code: "6204.62.4011",
      description: "Women's cotton denim trousers and breeches",
      countryOfOrigin: "Bangladesh",
      tariffRate: 16.6,
      notes: "Blue denim"
    },
    {
      category: "Apparel",
      code: "6403.99.6040",
      description: "Footwear with leather uppers",
      countryOfOrigin: "Italy",
      tariffRate: 10.0,
      notes: "For women, not protective footwear"
    },
    
    // Food
    {
      category: "Food",
      code: "0406.90.9900",
      description: "Cheeses and substitutes for cheese",
      countryOfOrigin: "France",
      tariffRate: 8.5,
      notes: "Includes hard and soft cheeses"
    },
    {
      category: "Food",
      code: "2204.21.5000",
      description: "Wine of fresh grapes in containers of 2 liters or less",
      countryOfOrigin: "Spain",
      tariffRate: 6.3,
      notes: "Red, white and rosé wines"
    },
    {
      category: "Food",
      code: "1806.90.0092",
      description: "Chocolate and other food preparations containing cocoa",
      countryOfOrigin: "Switzerland",
      tariffRate: 4.3,
      notes: "Confectionery"
    },
    
    // Automobiles
    {
      category: "Automobiles",
      code: "8703.23.0090",
      description: "Motor cars with spark-ignition engines of 1500-3000cc",
      countryOfOrigin: "Japan",
      tariffRate: 2.5,
      notes: "Passenger vehicles"
    },
    {
      category: "Automobiles",
      code: "8708.29.5060",
      description: "Parts and accessories of motor vehicles",
      countryOfOrigin: "Mexico",
      tariffRate: 2.5,
      notes: "Body parts excluding bumpers"
    },
    {
      category: "Automobiles",
      code: "8711.50.0000",
      description: "Motorcycles with reciprocating engine over 800cc",
      countryOfOrigin: "Germany",
      tariffRate: 2.4,
      notes: "High-performance motorcycles"
    },
    
    // Household
    {
      category: "Household",
      code: "6302.31.9020",
      description: "Bed linen of cotton, not printed",
      countryOfOrigin: "India",
      tariffRate: 6.7,
      notes: "Sheets and pillowcases"
    },
    {
      category: "Household",
      code: "8509.40.0040",
      description: "Electromechanical food grinders for domestic use",
      countryOfOrigin: "China",
      tariffRate: 4.2,
      notes: "Food processors"
    },
    
    // Furniture
    {
      category: "Furniture",
      code: "9401.61.4011",
      description: "Upholstered seats with wooden frames",
      countryOfOrigin: "Poland",
      tariffRate: 0.0,
      notes: "Chairs for household use"
    },
    {
      category: "Furniture",
      code: "9403.50.9045",
      description: "Wooden bedroom furniture",
      countryOfOrigin: "Vietnam",
      tariffRate: 0.0,
      notes: "Beds, dressers, and nightstands"
    },
    
    // Toys
    {
      category: "Toys",
      code: "9503.00.0073",
      description: "Toys representing animals or non-human creatures",
      countryOfOrigin: "China",
      tariffRate: 0.0,
      notes: "Stuffed toys"
    },
    
    // Medical Equipment
    {
      category: "Medical",
      code: "9018.90.8000",
      description: "Medical instruments and appliances",
      countryOfOrigin: "Germany",
      tariffRate: 0.0,
      notes: "Surgical instruments"
    },
    
    // Chemicals
    {
      category: "Chemicals",
      code: "2933.59.9500",
      description: "Heterocyclic compounds with nitrogen hetero-atom(s)",
      countryOfOrigin: "United Kingdom",
      tariffRate: 6.5,
      notes: "Pharmaceutical intermediates"
    },
    
    // Metals
    {
      category: "Metals",
      code: "7113.19.5000",
      description: "Articles of jewelry of precious metal",
      countryOfOrigin: "Thailand",
      tariffRate: 5.5,
      notes: "Gold jewelry"
    }
  ];

  // Create HTS codes for the shop
  logger.info(`Creating ${htsCodes.length} HTS codes for shop ${shopId}`);
  
  const results = [];
  for (const code of htsCodes) {
    const result = await api.htsCode.create({
      ...code,
      shop: {
        _link: shopId
      }
    });
    results.push(result);
  }

  logger.info(`Successfully created ${results.length} HTS codes for shop ${shopId}`);
  
  return {
    success: true,
    message: `${results.length} HTS codes created for shop ${shopId}`,
    codesCount: results.length,
    codes: results
  };
};

export const options: ActionOptions = {
  triggers: { api: true }
};