import { useState, useEffect } from "react";
import { AutoTable } from "@gadgetinc/react/auto/polaris";
import { useAction } from "@gadgetinc/react";
import { api } from "../api";
import {
  Page,
  Card,
  Text,
  Banner,
  Button,
  BlockStack,
  Box,
  Spinner,
} from "@shopify/polaris";
import { useNavigate } from "react-router";

// Helper function to format currency values
const formatCurrency = (value: number | null | undefined) => {
  if (value === null || value === undefined) return "-";
  return `$${value.toFixed(2)}`;
};

export default function DeliveredProductsPage() {
  const navigate = useNavigate();
  const [totalSavings, setTotalSavings] = useState<number>(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dataLoaded, setDataLoaded] = useState(false);

  // Get action hooks for seeding data
  const [{ fetching: seedingProducts }, seedSampleProducts] = useAction(api.seedSampleDeliveredProducts);
  const [{ fetching: seedingCodes }, seedSampleCodes] = useAction(api.seedSampleHTSCodes);

  // Seed sample data
  const seedData = async () => {
    try {
      setLoading(true);
      setError(null);
      // First seed HTS codes
      await seedSampleCodes({});
      // Then seed delivered products
      await seedSampleProducts({});
      setDataLoaded(true);
    } catch (err) {
      console.error("Error seeding sample data:", err);
      setError(`Error seeding data: ${err instanceof Error ? err.message : "An unknown error occurred"}`);
    } finally {
      setLoading(false);
    }
  };

  // Calculate total potential savings
  const calculateTotalSavings = async () => {
    try {
      const products = await api.deliveredProduct.findMany({
        select: {
          tariffPaid: true,
          htsCode: {
            tariffRate: true
          },
          product: {
            title: true
          }
        }
      });
      
      let total = 0;
      products.forEach(product => {
        if (product.tariffPaid && product.htsCode?.tariffRate) {
          const potentialSavings = product.tariffPaid - (product.tariffPaid * product.htsCode.tariffRate / 100);
          if (potentialSavings > 0) {
            total += potentialSavings;
          }
        }
      });
      
      setTotalSavings(total);
      if (products.length > 0) {
        setDataLoaded(true);
      }
    } catch (err) {
      console.error("Error calculating total savings:", err);
    }
  };

  // Calculate total savings when component mounts
  useEffect(() => {
    calculateTotalSavings();
  }, []);

  return (
    <Page
      title="Products with Potential Rebates"
      primaryAction={{
        content: dataLoaded ? "Refresh Data" : "Seed Sample Data",
        onAction: dataLoaded ? calculateTotalSavings : seedData
      }}
      secondaryActions={[
        {
          content: "Go to Dashboard",
          onAction: () => navigate("/")
        }
      ]}
    >
      <BlockStack gap="400">
        {/* Error banner */}
        {error && (
          <Banner title="Error" tone="critical">
            <p>{error}</p>
          </Banner>
        )}

        {/* Loading indicator */}
        {(loading || seedingProducts || seedingCodes) && (
          <Card>
            <Box padding="400">
              <BlockStack gap="400" align="center">
                <Spinner size="large" />
                <Text as="p" variant="bodyMd">
                  {seedingProducts || seedingCodes ? "Seeding sample data..." : "Loading..."}
                </Text>
              </BlockStack>
            </Box>
          </Card>
        )}

        {/* Products table */}
        <Card>
          <BlockStack gap="400">
            <Text as="h2" variant="headingMd">Delivered Products</Text>
            
            <AutoTable
              model={api.deliveredProduct}
              columns={[
                "product.title",
                "order.name",
                "htsCode.code",
                {
                  header: "Tariff Paid",
                  field: "tariffPaid"
                },
                {
                  header: "Potential Savings",
                  render: ({ record }) => {
                    if (!record.tariffPaid || !record.htsCode?.tariffRate) {
                      return "-";
                    }
                    
                    const potentialSavings = record.tariffPaid - (record.tariffPaid * record.htsCode.tariffRate / 100);
                    return formatCurrency(potentialSavings);
                  }
                }
              ]}
              select={{
                product: { title: true },
                order: { name: true },
                htsCode: { code: true, tariffRate: true },
                tariffPaid: true
              }}
              onLoadFailure={(error: { message: string }) => {
                setError(`Failed to load data: ${error.message}`);
                setDataLoaded(false);
              }}
              onLoadSuccess={() => {
                setDataLoaded(true);
                calculateTotalSavings();
              }}
            />
          </BlockStack>
        </Card>

        {/* Total savings */}
        {dataLoaded && (
          <Box padding="300">
            <Text as="p" variant="headingMd">
              Total Potential Savings: {formatCurrency(totalSavings)}
            </Text>
            
            {!loading && (
              <Box paddingBlockStart="300">
                <Button onClick={seedData} loading={seedingProducts || seedingCodes}>
                  Seed More Sample Data
                </Button>
              </Box>
            )}
          </Box>
        )}
      </BlockStack>
    </Page>
  );
}
