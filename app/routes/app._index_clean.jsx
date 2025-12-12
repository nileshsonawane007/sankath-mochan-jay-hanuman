import { useEffect, useState } from "react";
import {
  Page,
  Layout,
  Text,
  Card,
  Button,
  BlockStack,
  Box,
  InlineStack,
  Badge,
  DataTable,
  Spinner,
  Link,
} from "@shopify/polaris";
import { TitleBar, useAppBridge } from "@shopify/app-bridge-react";
import { authenticate } from "../shopify.server";

export const loader = async ({ request }) => {
  await authenticate.admin(request);
  return null;
};

export default function Index() {
  const shopify = useAppBridge();
  const [themes, setThemes] = useState([]);
  const [themesLoading, setThemesLoading] = useState(false);
  const [themesError, setThemesError] = useState(null);

  // Function to fetch themes
  const fetchThemes = async () => {
    setThemesLoading(true);
    setThemesError(null);
    
    try {
      const response = await fetch('/api/theme-check');
      const data = await response.json();
      
      if (data.success) {
        setThemes(data.themes);
        shopify.toast.show(`Loaded ${data.count} themes`);
      } else {
        setThemesError(data.error || 'Failed to fetch themes');
        shopify.toast.show('Failed to load themes', { isError: true });
      }
    } catch (error) {
      setThemesError('Network error occurred');
      shopify.toast.show('Network error occurred', { isError: true });
    } finally {
      setThemesLoading(false);
    }
  };

  // Load themes on component mount
  useEffect(() => {
    fetchThemes();
  }, []);

  return (
    <Page>
      <TitleBar title="Store Theme Manager" />
      <BlockStack gap="500">
        <Layout>
          <Layout.Section>
            <Card>
              <BlockStack gap="300">
                <InlineStack align="space-between">
                  <Text as="h2" variant="headingMd">
                    Store Themes
                  </Text>
                  <Button 
                    onClick={fetchThemes} 
                    loading={themesLoading}
                    size="slim"
                  >
                    Refresh Themes
                  </Button>
                </InlineStack>
                
                {themesLoading && (
                  <Box padding="400">
                    <InlineStack gap="200" align="center">
                      <Spinner size="small" />
                      <Text>Loading themes...</Text>
                    </InlineStack>
                  </Box>
                )}
                
                {themesError && (
                  <Box 
                    padding="400" 
                    background="bg-surface-critical" 
                    borderRadius="200"
                  >
                    <Text tone="critical">Error: {themesError}</Text>
                  </Box>
                )}
                
                {!themesLoading && !themesError && themes.length > 0 && (
                  <Box>
                    <DataTable
                      columnContentTypes={['text', 'text', 'text', 'text']}
                      headings={['Theme Name', 'Role', 'Created', 'Updated']}
                      rows={themes.map(theme => [
                        theme.name,
                        <Badge 
                          key={theme.id}
                          tone={theme.role === 'MAIN' ? 'success' : 'info'}
                        >
                          {theme.role}
                        </Badge>,
                        new Date(theme.createdAt).toLocaleDateString(),
                        new Date(theme.updatedAt).toLocaleDateString()
                      ])}
                    />
                    <Box paddingBlockStart="300">
                      <Text variant="bodySm" tone="subdued">
                        Total themes: {themes.length}
                      </Text>
                    </Box>
                  </Box>
                )}
                
                {!themesLoading && !themesError && themes.length === 0 && (
                  <Box padding="400">
                    <Text>No themes found</Text>
                  </Box>
                )}
              </BlockStack>
            </Card>
          </Layout.Section>
        </Layout>
      </BlockStack>
    </Page>
  );
}
