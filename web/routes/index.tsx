import { AutoForm, AutoTable } from "@gadgetinc/react/auto/polaris";
import {
  Banner,
  BlockStack,
  Box,
  Button,
  Card,
  InlineStack,
  Layout,
  Link,
  Page,
  Text,
} from "@shopify/polaris";
import { api } from "../api";
import { useNavigate } from "react-router";

export const IndexPage = () => {
  const navigate = useNavigate();

  return (
    <Page title="HTS Tariff Management">
      <Layout>
        <Layout.Section>
          <Banner tone="success">
            <Text variant="bodyMd" as="p">
              Successfully connected your Gadget app to Shopify
            </Text>
          </Banner>
        </Layout.Section>
        <Layout.Section>
          <Card>
            <Box padding="400">
              <BlockStack gap="400">
                <Text as="h2" variant="headingLg">
                  HTS Code and Tariff Management
                </Text>
                <Text as="p" variant="bodyMd">
                  This app helps you manage your Harmonized Tariff Schedule (HTS) codes for international shipments, 
                  calculate potential tariff savings, and track delivered products across borders. 
                  Use it to ensure accurate customs documentation and identify opportunities for duty refunds.
                </Text>
                <InlineStack gap="200" wrap={false}>
                  <Button 
                    variant="primary" 
                    onClick={() => navigate('/delivered-products')}
                  >
                    View Delivered Products
                  </Button>
                </InlineStack>
                <BlockStack gap="300">
                  <Text as="h3" variant="headingMd">
                    Quick Setup
                  </Text>
                  <Text as="p" variant="bodyMd">
                    Need sample data to test the app? Use these actions to load sample data:
                  </Text>
                  <InlineStack gap="300" wrap={false}> 
                    <Box paddingBlockEnd="300">
                      <AutoForm 
                        action={api.seedSampleHTSCodes} 
                        title="HTS Codes" 
                        submitLabel="Load Sample HTS Codes" 
                      />
                    </Box>
                    <Box paddingBlockEnd="300">
                      <AutoForm 
                        action={api.createTestDeliveredProducts} 
                        title="Test Delivered Products" 
                        submitLabel="Generate Test Products" 
                      />
                    </Box>
                  </InlineStack>
                </BlockStack>
              </BlockStack>
            </Box>
          </Card>
        </Layout.Section>
        <Layout.Section>
          <Card padding="0">
            {/* use Autocomponents to build UI quickly: https://docs.gadget.dev/guides/frontend/autocomponents  */}
            <AutoTable
              //@ts-ignore
              model={api.shopifyShop}
              columns={["name", "countryName", "currency", "customerEmail"]}
            />
            <Box padding="400">
              <Text variant="headingMd" as="h6">
                Shop records fetched from:{" "}
                <Link
                  url={`/edit/${window.gadgetConfig.env.GADGET_ENV}/model/DataModel-Shopify-Shop/data`}
                  target="_blank"
                  removeUnderline
                >
                  api/models/shopifyShop/data
                </Link>
              </Text>
            </Box>
          </Card>
        </Layout.Section>
      </Layout>
    </Page>
  );
};
