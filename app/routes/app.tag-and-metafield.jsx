import { useState } from "react";
import {
  Page,
  Layout,
  Card,
  Box,
  Text,
  InlineStack,
  BlockStack,
  Divider,
  Badge,
  Button
} from "@shopify/polaris";

export default function TagMetafields() {
  const [result, setResult] = useState(null);
  const [loadingVariant, setLoadingVariant] = useState(false);
  const [loadingTag, setLoadingTag] = useState(false);
  const [tagEnabled, setTagEnabled] = useState(false);
  const [metafieldEnabled, setMetafieldEnabled] = useState(false); 


  async function handleVariantLocationSync() {
    setResult(null);
    setLoadingVariant(true);
    const res = await fetch("/api/variant-location-sync", { method: "POST" });
    const data = await res.json();
    setResult(data);
    setLoadingVariant(false);
  }

  async function handleProductTagSync() {
    setResult(null);
    setLoadingTag(true);
    const res = await fetch("/api/product-tag-sync", { method: "POST" });
    const data = await res.json();
    setResult(data);
    setLoadingTag(false);
  }

  return (
    <Page title="Auto tagging" backAction={{ url: "#", content: "Auto tagging" }}>
      <Layout>
        <Layout.Section>
          <Card roundedAbove="sm">
            <Box padding="400" background="bg-fill-info">
              <Text as="h3" variant="headingMd">
                <InlineStack gap="200" blockAlign="center">
                  <span>ℹ️</span> Product Tags are now legacy
                </InlineStack>
              </Text>
            </Box>
            <Box padding="400">
              <Text variant="bodyMd">
                Tags are now considered legacy. We recommend switching to Location Metafields -
                they provide the same benefits but are more reliable and flexible.
              </Text>
              <ul style={{ marginTop: 12, marginLeft: 20 }}>
                <li>🍀 Tags are shared and fragile - other apps can overwrite them.</li>
                <li>🛠️ No bulk tag updates - difficult for large catalogs.</li>
                <li>🎯 Metafields work per variant — better control than tags.</li>
                <li>📅 Daily sync ensures accurate and up-to-date location data.</li>
              </ul>
            </Box>
          </Card>
          <Box paddingBlockStart="600" />
        </Layout.Section>
      </Layout>
      <Layout>
        {/* LEFT SECTION */}
        <Layout.Section variant="oneThird">
          <BlockStack gap="200">
            <Text as="h3" variant="headingMd">Auto tagging</Text>
            <Text tone="subdued">Manage auto tagging settings</Text>
            <Box paddingBlockStart="300">
              <Button>Learn more</Button>
            </Box>
          </BlockStack>
        </Layout.Section>
        {/* RIGHT SECTION */}
        <Layout.Section>
           
          <BlockStack gap="600">
            
            <Card roundedAbove="sm">
              <InlineStack align="end" gap="300">
                <Badge tone={tagEnabled ? "success" : "critical"}>
                  {tagEnabled ? "Enabled" : "Disabled"}
                </Badge>
                 <Button onClick={() => setTagEnabled(!tagEnabled)} variant="primary" tone="info">
                  {tagEnabled ? "Disable Tag" : "Enable Tag"}
                </Button>
              </InlineStack>
                  <div
                    style={{
                      opacity: tagEnabled ? 1 : 0.4,
                      pointerEvents: tagEnabled ? "auto" : "none",
                      filter: tagEnabled ? "none" : "grayscale(80%)",
                      transition: "0.2s ease",
                    }}
                  >
              <BlockStack gap="200">
                <Box padding="400">
                  <Text as="h2" variant="headingMd">Auto tagging</Text>
                  <Text tone="subdued" variant="bodyMd">
                    Disabling will remove location tags from all active products
                    in the online sales channel
                  </Text>
                </Box>
                <Divider />
                <Box
                  style={{
                    border: "1px solid #E1E3E5",
                    borderRadius: "12px",
                    padding: "12px 16px",
                    background: "#fff",
                    display: "inline-block",
                  }}
                >
                  <InlineStack align="space-between" blockAlign="center" gap="400">
                    <Box>
                      <InlineStack gap="300" blockAlign="center">
                        <Text as="h3" variant="headingMd">Product Auto Tagging</Text>
                      </InlineStack>
                    </Box>
                    <Button onClick={handleProductTagSync} loading={loadingTag} primary>Sync Auto tagging</Button>
                  </InlineStack>
                </Box>
                <Box gap="400" padding="400">
                  <Text as="h3" variant="headingMd">Re-Tag products</Text>
                  <Text tone="subdued" variant="bodyMd">
                    Use the Re-tag button to re-add location tags. Only use this if tags were
                    overwritten by other apps.
                  </Text>
                  <Box paddingBlockStart="300">
                    <Button onClick={handleProductTagSync} loading={loadingTag}>Retag Sync</Button>
                  </Box>
                </Box>
              </BlockStack>
              </div>
            </Card>
            {/* AUTO Metafields */}
            <Card roundedAbove="sm" gap="400">
                <InlineStack align="end" gap="300">
                  <Badge tone={metafieldEnabled ? "success" : "critical"}>
                    {metafieldEnabled ? "Enabled" : "Disabled"}
                  </Badge>

                  <Button
                    onClick={() => setMetafieldEnabled(!metafieldEnabled)}
                    variant="primary"
                    tone="info"
                  >
                    {metafieldEnabled ? "Disable Metafields" : "Enable Metafields"}
                  </Button>
                </InlineStack>
                  <div
                    style={{
                      opacity: metafieldEnabled ? 1 : 0.4,
                      pointerEvents: metafieldEnabled ? "auto" : "none",
                      filter: metafieldEnabled ? "none" : "grayscale(80%)", 
                      transition: "0.2s ease",
                    }}
                  >
              <BlockStack gap="500">
                <Box padding="400">
                  <Text as="h2" variant="headingMd">Auto Metafields</Text>
                  <Text tone="subdued" variant="bodyMd">
                    Disabling will remove location metafields from all active products
                    in the online sales channel
                  </Text>
                </Box>
                <Divider />
                {/* AUTO METAFIELDS ROW */}
                <Box padding="400"
                  style={{
                    border: "1px solid #E1E3E5",
                    borderRadius: "12px",
                    padding: "12px 16px",
                    background: "#fff",
                    display: "inline-block",
                  }}
                >
                  <InlineStack align="space-between" blockAlign="center">
                    <InlineStack gap="300" blockAlign="center">
                      <Text as="h3" variant="headingMd">Product Auto Metafields</Text>
                      
                    </InlineStack>
                     <Button onClick={handleVariantLocationSync} loading={loadingVariant} primary>Sync Auto Metafields</Button>
                  </InlineStack>
                </Box>
                {/* RETAG PRODUCTS */}
                <Box padding="400">
                  <Text as="h3" variant="headingMd">Re-Metafields products</Text>
                  <Text tone="subdued" variant="bodyMd">
                    Use the Re-create Metafields button to re-add location metafields. Only use this if
                    metafields were overwritten by other apps.
                  </Text>
                  <Box paddingBlockStart="300">
                    <Button onClick={handleVariantLocationSync} loading={loadingVariant}>ReCreate Metafields</Button>
                  </Box>
                </Box>
              </BlockStack>
              </div>
            </Card>
            {/* Result Output */}
            {result && (
              <Card>
                <Box padding="400">
                  <pre style={{ marginTop: 20, background: "#f4f4f4", padding: 10 }}>
                    {JSON.stringify(result, null, 2)}
                  </pre>
                </Box>
              </Card>
            )}
          </BlockStack>
        </Layout.Section>
      </Layout>
    </Page>
  );
}
