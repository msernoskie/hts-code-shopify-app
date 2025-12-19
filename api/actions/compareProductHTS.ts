import { ActionOptions, assert } from "gadget-server";

export const run: ActionRun = async ({ params, logger, api, connections }) => {
  const { shopId, productId, countryOfOrigin, includeInactive = false } = params;
  
  // Validate that the shop exists
  try {
    await api.shopifyShop.findOne(assert(shopId, "shopId is required"));
  } catch (error) {
    logger.error(`Shop with ID ${shopId} not found`);
    throw new Error(`Shop with ID ${shopId} not found`);
  }

  // Validate that the product exists and fetch its details
  let product;
  try {
    product = await api.shopifyProduct.findOne(assert(productId, "productId is required"), { 
      select: { 
        id: true,
        title: true, 
        body: true,
        productType: true,
        vendor: true,
        tags: true
      } 
    });
  } catch (error) {
    logger.error(`Product with ID ${productId} not found`);
    throw new Error(`Product with ID ${productId} not found`);
  }

  // Query HTS codes that match the shop ID
  let htsCodesFilter: any = {
    shopId: { equals: shopId }
  };

  // Add country of origin filter if provided
  if (countryOfOrigin) {
    htsCodesFilter.countryOfOrigin = { equals: countryOfOrigin };
  }

  // Include active status filter if includeInactive is false
  if (!includeInactive) {
    htsCodesFilter.isActive = { equals: true };
  }

  const htsCodes = await api.htsCode.findMany({
    filter: htsCodesFilter,
    select: {
      id: true,
      code: true,
      description: true,
      category: true,
      countryOfOrigin: true,
      tariffRate: true,
      notes: true,
      isActive: true
    }
  });

  // Extract searchable content from the product
  const productContent = [
    product.title || "",
    product.body || "",
    product.productType || "",
    product.vendor || ""
  ].join(" ").toLowerCase();

  // Add tags if they exist
  const productTags = product.tags ? (Array.isArray(product.tags) ? product.tags.join(" ") : String(product.tags)) : "";
  if (productTags) {
    productContent.concat(" " + productTags.toLowerCase());
  }

  // Perform keyword matching and calculate relevance scores
  const matches = htsCodes.map(htsCode => {
    // Extract searchable content from the HTS code
    const htsContent = [
      htsCode.description || "",
      htsCode.category || "",
      htsCode.notes || ""
    ].join(" ").toLowerCase();

    // Simple keyword matching: Count word occurrences
    // Split product content into words
    const words = productContent.split(/\s+/).filter(word => word.length > 3);
    
    // Calculate relevance score based on keyword matches
    let score = 0;
    for (const word of words) {
      if (htsContent.includes(word)) {
        // Increase score based on word frequency and position
        const wordFrequency = (htsContent.match(new RegExp(`\\b${word}\\b`, 'gi')) || []).length;
        score += wordFrequency * 2;
        
        // Give higher weight if the word appears in the category
        if (htsCode.category && htsCode.category.toLowerCase().includes(word)) {
          score += 5;
        }
      }
    }

    return {
      htsCode,
      relevanceScore: score
    };
  }).filter(match => match.relevanceScore > 0); // Only include matches with a relevance score

  // Sort matches by relevance score in descending order
  matches.sort((a, b) => b.relevanceScore - a.relevanceScore);

  // Return matched HTS codes with product details
  return {
    productDetails: {
      id: product.id,
      title: product.title,
      description: product.body,
      productType: product.productType,
      vendor: product.vendor,
      tags: product.tags
    },
    matches: matches.map(match => ({
      ...match.htsCode,
      relevanceScore: match.relevanceScore
    }))
  };
};



export const params = {
  shopId: { type: "string" },
  productId: { type: "string" },
  countryOfOrigin: { type: "string" },
  includeInactive: { type: "boolean" }
};

export const options: ActionOptions = {
  triggers: { api: true }
};