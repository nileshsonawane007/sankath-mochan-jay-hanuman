// import { json } from "@remix-run/node";
// import { authenticate } from "../shopify.server.js";
// import {
//   Page,
//   Layout,
//   Card,
//   Box,
//   BlockStack,
//   InlineStack,
//   Divider,
//   Text,
//   Button,
//   Badge,
//   Banner,
// } from "@shopify/polaris";


// export const action = async ({ request }) => {
//   const { admin } = await authenticate.admin(request);
//   const formData = await request.formData();
//   const intent = formData.get("intent");

//   if (intent === "add-location-tag") {
//     // 1. Get all products and their variants
//     let allProducts = [];
//     let hasNextPage = true;
//     let cursor = null;
//     while (hasNextPage) {
//       const getProductsQuery = `
//         query GetProducts($cursor: String) {
//           products(first: 20, after: $cursor) {
//             pageInfo { hasNextPage }
//             edges {
//               cursor
//               node {
//                 id
//                 tags
//                 title
//                 variants(first: 20) {
//                   edges {
//                     node {
//                       id
//                       inventoryItem {
//                         inventoryLevels(first: 50) {
//                           edges {
//                             node {
//                               location {
//                                 name
//                               }
//                             }
//                           }
//                         }
//                       }
//                     }
//                   }
//                 }
//               }
//             }
//           }
//         }
//       `;
//       const res = await admin.graphql(getProductsQuery, { variables: { cursor } });
//       const json = await res.json();
//       const edges = json.data.products.edges;
//       edges.forEach((edge) => allProducts.push(edge.node));
//       hasNextPage = json.data.products.pageInfo.hasNextPage;
//       cursor = hasNextPage ? edges[edges.length - 1].cursor : null;
//     }
//     // 2. For each product, collect all unique location names from its variants
//     const productUpdateMutation = `
//       mutation ProductUpdate($id: ID!, $tags: [String!]) {
//         productUpdate(product: {id: $id, tags: $tags}) {
//           product { id tags }
//           userErrors { field message }
//         }
//       }
//     `;
//     const tagResults = [];
//     for (const product of allProducts) {
//       const locationNames = new Set();
//       for (const variantEdge of product.variants.edges) {
//         const levels = variantEdge.node.inventoryItem?.inventoryLevels?.edges || [];
//         for (const lvl of levels) {
//           if (lvl.node.location?.name) locationNames.add(lvl.node.location.name);
//         }
//       }
//       // Merge with existing tags, avoid duplicates
//       const tags = Array.from(new Set([...product.tags, ...locationNames]));
//       const updateRes = await admin.graphql(productUpdateMutation, {
//         variables: { id: product.id, tags },
//       });
//       const updateData = await updateRes.json();
//       tagResults.push({
//         product: product.title,
//         id: product.id,
//         tags: updateData.data.productUpdate.product.tags,
//         errors: updateData.data.productUpdate.userErrors,
//       });
//     }
//     console.log("Location name tags added to products.", tagResults);
//     return json({
//       message: "Location name tags added to all products.",
//       totalProducts: allProducts.length,
//       tagResults,
//     });
//   }

//   const checkDefinitionQuery = `
//     query MetafieldDefinitionExists {
//       metafieldDefinitions(first: 1, namespace: "custom", key: "new-variant-locations", ownerType: PRODUCTVARIANT) {
//         edges {
//           node {
//             id
//             name
//             namespace
//             key
//             type { name }
//           }
//         }
//       }
//     }
//   `;

//   const checkRes = await admin.graphql(checkDefinitionQuery);
//   const checkData = await checkRes.json();
//   const existingDef = checkData.data.metafieldDefinitions.edges[0]?.node;

//   let defData;
//   if (!existingDef) {
//     // Create definition if not exists
//     const metafieldDefinitionMutation = `
//       mutation CreateVariantMetafieldDefinition {
//         metafieldDefinitionCreate(
//           definition: {
//             name: "My New Variant Locations"
//             namespace: "custom"
//             key: "new-variant-locations"
//             type: "list.single_line_text_field"
//             ownerType: PRODUCTVARIANT
//           }
//         ) {
//           createdDefinition {
//             id
//             name
//             namespace
//             key
//             type { name }
//           }
//           userErrors { field message }
//         }
//       }
//     `;
//     const defRes = await admin.graphql(metafieldDefinitionMutation);
//     defData = await defRes.json();
//     console.log("Metafield definition created:", defData);
//   } else {
//     defData = { existingDefinition: existingDef };
//     console.log("Metafield definition already exists:", existingDef);
//   }

//   const allVariants = [];
//   let hasNextPage = true;
//   let cursor = null;

//   while (hasNextPage) {
//     const getVariantsQuery = `
//       query GetVariants($cursor: String) {
//         productVariants(first: 250, after: $cursor) {
//           pageInfo {
//             hasNextPage
//           }
//           edges {
//             cursor
//             node {
//               id
//               title
//             }
//           }
//         }
//       }
//     `;

//     const res = await admin.graphql(getVariantsQuery, {
//       variables: { cursor },
//     });

//     const json = await res.json();
//     const edges = json.data.productVariants.edges;

//     edges.forEach((edge) => allVariants.push(edge.node));

//     hasNextPage = json.data.productVariants.pageInfo.hasNextPage;

//     cursor = hasNextPage ? edges[edges.length - 1].cursor : null;
//   }

//   console.log("Total variants:", allVariants.length);
//   const variantLocationsQuery = `
//     query GetVariantLocations($id: ID!) {
//       productVariant(id: $id) {
//         inventoryItem {
//           inventoryLevels(first: 50) {
//             edges {
//               node {
//                 location {
//                   name
//                 }
//               }
//             }
//           }
//         }
//       }
//     }
//   `;

//   // ----------------------------------------------------
//   // 4) MUTATION TO SET VARIANT METAFIELD
//   // ----------------------------------------------------
//   const setMetafieldMutation = `
//     mutation SetVariantMetafield($ownerId: ID!, $value: String!) {
//       metafieldsSet(
//         metafields: [
//           {
//             ownerId: $ownerId
//             namespace: "custom"
//             key: "new-variant-locations"
//             type: "list.single_line_text_field"
//             value: $value
//           }
//         ]
//       ) {
//         metafields {
//           id
//           key
//           value
//         }
//         userErrors {
//           message
//         }
//       }
//     }
//   `;

//   // ----------------------------------------------------
//   // 5) LOOP ALL VARIANTS AND CREATE METAFIELDS
//   // ----------------------------------------------------
//   const results = [];

//   for (const variant of allVariants) {
//     const variantId = variant.id;

//     // Fetch locations
//     const locRes = await admin.graphql(variantLocationsQuery, {
//       variables: { id: variantId },
//     });

//     const locData = await locRes.json();

//     const levels =
//       locData.data.productVariant.inventoryItem?.inventoryLevels.edges || [];

//     const locationNames = levels.map((lvl) => lvl.node.location.name);

//     // Convert to JSON list string
//     const metafieldValue = JSON.stringify(locationNames);
//     console.log(`Variant: ${variant.title}, Locations: ${metafieldValue}`);
//     // Save metafield
//     const metaRes = await admin.graphql(setMetafieldMutation, {
//       variables: {
//         ownerId: variantId,
//         value: metafieldValue,
//       },
//     });

//     const metaData = await metaRes.json();
//    console.log("Metafield set result:", metaData);
//     results.push({
//       variant: variant.title,
//       id: variantId,
//       locations: locationNames,
//       metafield: metaData.data.metafieldsSet,
//     });
//   }

//   return json({
//     message: "Structured metafields created for ALL variants.",
//     createdDefinition: defData,
//     totalVariants: allVariants.length,
//     results,
//   });
// };

// export default function TagMetafields() {
//   return (
//     <Page title="Auto tagging" backAction={{ url: "#", content: "Auto tagging" }}>
//       <Layout>
//         <Layout.Section>
//           <Card roundedAbove="sm">
//             <Box padding="400" background="bg-fill-info">
//               <Text as="h3" variant="headingMd">
//                 <InlineStack gap="200" blockAlign="center">
//                   <span>ℹ️</span> Product Tags are now legacy
//                 </InlineStack>
//               </Text>
//             </Box>

//             <Box padding="400">
//               <Text variant="bodyMd">
//                 Tags are now considered legacy. We recommend switching to Location Metafields -
//                 they provide the same benefits but are more reliable and flexible.
//               </Text>

//               <ul style={{ marginTop: 12, marginLeft: 20 }}>
//                 <li>🍀 Tags are shared and fragile - other apps can overwrite them.</li>
//                 <li>🛠️ No bulk tag updates - difficult for large catalogs.</li>
//                 <li>🎯 Metafields work per variant — better control than tags.</li>
//                 <li>📅 Daily sync ensures accurate and up-to-date location data.</li>
//               </ul>
//             </Box>
//           </Card>
//           <Box paddingBlockStart="600" />
//         </Layout.Section>
//       </Layout>

//       <Layout>

//         {/* LEFT SECTION */}
//         <Layout.Section variant="oneThird">
//           <BlockStack gap="200">
//             <Text as="h3" variant="headingMd">Auto tagging</Text>
//             <Text tone="subdued">Manage auto tagging settings</Text>

//             <Box paddingBlockStart="300">
//               <Button>Learn more</Button>
//             </Box>
//           </BlockStack>
//         </Layout.Section>

//         {/* RIGHT SECTION */}
//         <Layout.Section>
//           <BlockStack gap="600">
//             <Card roundedAbove="sm">
//               <BlockStack gap="200">
//                 <Box padding="400">
//                   <button>Enable Auto tagging</button>
//                   <Text as="h2" variant="headingMd">Auto tagging</Text>
//                   <Text tone="subdued" variant="bodyMd">
//                     Disabling will remove location tags from all active products
//                     in the online sales channel
//                   </Text>
//                 </Box>
//                 <Divider />
//                 <Box
//                   style={{
//                     border: "1px solid #E1E3E5",
//                     borderRadius: "12px",
//                     padding: "12px 16px",
//                     background: "#fff",
//                     display: "inline-block",
//                   }}
//                 >
//                   <InlineStack align="space-between" blockAlign="center" gap="400">

//                     <Box>
//                       <InlineStack gap="300" blockAlign="center">
//                         <Text as="h3" variant="headingMd">Product Auto Tagging</Text>
//                         <Badge tone="success">Enabled</Badge>
//                       </InlineStack>
//                     </Box>

//                     <form method="post">
//                       <button type="submit" name="intent" value="remove-location-tag" style={{ border: "none", background: "transparent" }}>
//                         <Button tone="critical">Turn On</Button>
//                       </button>
//                     </form>

//                   </InlineStack>
//                 </Box>

//                 <Box gap="400" padding="400">
//                   <Text as="h3" variant="headingMd">Re-Tag products</Text>
//                   <Text tone="subdued" variant="bodyMd">
//                     Use the Re-tag button to re-add location tags. Only use this if tags were
//                     overwritten by other apps.
//                   </Text>
//                   <Box paddingBlockStart="300">
//                     <form method="post">
//                       <button type="submit" name="intent" value="add-location-tag" style={{ border: "none", background: "transparent" }}>
//                         <Button>Retag products</Button>
//                       </button>
//                     </form>
//                   </Box>
//                 </Box>
//               </BlockStack>
//             </Card>

//             {/* AUTO Metafields */}

//             <Card roundedAbove="sm" gap="400">
//               <BlockStack gap="500">
//                 <Box padding="400">
//                   <button>Enable Auto Metafields</button>
//                   <Text as="h2" variant="headingMd">Auto Metafields</Text>
//                   <Text tone="subdued" variant="bodyMd">
//                     Disabling will remove location metafields from all active products
//                     in the online sales channel
//                   </Text>
//                 </Box>
//                 <Divider />

//                 {/* AUTO METAFIELDS ROW */}
//                 <Box padding="400"
//                   style={{
//                     border: "1px solid #E1E3E5",
//                     borderRadius: "12px",
//                     padding: "12px 16px",
//                     background: "#fff",
//                     display: "inline-block",
//                   }}
//                 >
//                   <InlineStack align="space-between" blockAlign="center">
//                     <InlineStack gap="300" blockAlign="center">
//                       <Text as="h3" variant="headingMd">Product Auto Metafields</Text>
//                       <Badge tone="success">Enabled</Badge>
//                     </InlineStack>
//                     <form method="post">
//                       <button type="submit" name="intent" value="remove-variant-metafields" style={{ border: "none", background: "transparent" }}>
//                         <Button tone="critical">Turn off</Button>
//                       </button>
//                     </form>
//                   </InlineStack>
//                 </Box>

//                 {/* RETAG PRODUCTS */}
//                 <Box padding="400">
//                   <Text as="h3" variant="headingMd">Re-Metafields products</Text>
//                   <Text tone="subdued" variant="bodyMd">
//                     Use the Re-create Metafields button to re-add location metafields. Only use this if
//                     metafields were overwritten by other apps.
//                   </Text>

//                   <Box paddingBlockStart="300">
//                     <form method="post">
//                       <button type="submit" name="intent" value="variant-metafields" style={{ border: "none", background: "transparent" }}>
//                         <Button>ReCreate Metafields</Button>
//                       </button>
//                     </form>
//                   </Box>
//                 </Box>
//               </BlockStack>
//             </Card>
//           </BlockStack>
//         </Layout.Section>

//       </Layout>

//     </Page>
//   );
// }




// import { useState } from "react";
// import {
//   Page,
//   Layout,
//   Card,
//   Box,
//   Text,
//   InlineStack,
//   BlockStack,
//   Divider,
//   Badge,
//   Button
// } from "@shopify/polaris";

// export default function TagMetafields() {
//   const [result, setResult] = useState(null);
//   const [loadingVariant, setLoadingVariant] = useState(false);
//   const [loadingTag, setLoadingTag] = useState(false);
//   const [tagEnabled, setTagEnabled] = useState(false);
//   const [metafieldEnabled, setMetafieldEnabled] = useState(false); 


//   async function handleVariantLocationSync() {
//     setResult(null);
//     setLoadingVariant(true);
//     const res = await fetch("/api/variant-location-sync", { method: "POST" });
//     const data = await res.json();
//     setResult(data);
//     setLoadingVariant(false);
//   }

//   async function handleProductTagSync() {
//     setResult(null);
//     setLoadingTag(true);
//     const res = await fetch("/api/product-tag-sync", { method: "POST" });
//     const data = await res.json();
//     setResult(data);
//     setLoadingTag(false);
//   }

//   return (
//     <Page title="Auto tagging" backAction={{ url: "#", content: "Auto tagging" }}>
//       <Layout>
//         <Layout.Section>
//           <Card roundedAbove="sm">
//             <Box padding="400" background="bg-fill-info">
//               <Text as="h3" variant="headingMd">
//                 <InlineStack gap="200" blockAlign="center">
//                   <span>ℹ️</span> Product Tags are now legacy
//                 </InlineStack>
//               </Text>
//             </Box>
//             <Box padding="400">
//               <Text variant="bodyMd">
//                 Tags are now considered legacy. We recommend switching to Location Metafields -
//                 they provide the same benefits but are more reliable and flexible.
//               </Text>
//               <ul style={{ marginTop: 12, marginLeft: 20 }}>
//                 <li>🍀 Tags are shared and fragile - other apps can overwrite them.</li>
//                 <li>🛠️ No bulk tag updates - difficult for large catalogs.</li>
//                 <li>🎯 Metafields work per variant — better control than tags.</li>
//                 <li>📅 Daily sync ensures accurate and up-to-date location data.</li>
//               </ul>
//             </Box>
//           </Card>
//           <Box paddingBlockStart="600" />
//         </Layout.Section>
//       </Layout>
//       <Layout>
//         {/* LEFT SECTION */}
//         <Layout.Section variant="oneThird">
//           <BlockStack gap="200">
//             <Text as="h3" variant="headingMd">Auto tagging</Text>
//             <Text tone="subdued">Manage auto tagging settings</Text>
//             <Box paddingBlockStart="300">
//               <Button>Learn more</Button>
//             </Box>
//           </BlockStack>
//         </Layout.Section>
//         {/* RIGHT SECTION */}
//         <Layout.Section>
           
//           <BlockStack gap="600">
            
//             <Card roundedAbove="sm">
//               <InlineStack align="end" gap="300">
//                 <Badge tone={tagEnabled ? "success" : "critical"}>
//                   {tagEnabled ? "Enabled" : "Disabled"}
//                 </Badge>
//                  <Button onClick={() => setTagEnabled(!tagEnabled)} variant="primary" tone="info">
//                   {tagEnabled ? "Disable Tag" : "Enable Tag"}
//                 </Button>
//               </InlineStack>
//                   <div
//                     style={{
//                       opacity: tagEnabled ? 1 : 0.4,
//                       pointerEvents: tagEnabled ? "auto" : "none",
//                       filter: tagEnabled ? "none" : "grayscale(80%)",
//                       transition: "0.2s ease",
//                     }}
//                   >
//               <BlockStack gap="200">
//                 <Box padding="400">
//                   <Text as="h2" variant="headingMd">Auto tagging</Text>
//                   <Text tone="subdued" variant="bodyMd">
//                     Disabling will remove location tags from all active products
//                     in the online sales channel
//                   </Text>
//                 </Box>
//                 <Divider />
//                 <Box
//                   style={{
//                     border: "1px solid #E1E3E5",
//                     borderRadius: "12px",
//                     padding: "12px 16px",
//                     background: "#fff",
//                     display: "inline-block",
//                   }}
//                 >
//                   <InlineStack align="space-between" blockAlign="center" gap="400">
//                     <Box>
//                       <InlineStack gap="300" blockAlign="center">
//                         <Text as="h3" variant="headingMd">Product Auto Tagging</Text>
//                       </InlineStack>
//                     </Box>
//                     <Button onClick={handleProductTagSync} loading={loadingTag} primary>Sync Auto tagging</Button>
//                   </InlineStack>
//                 </Box>
//                 <Box gap="400" padding="400">
//                   <Text as="h3" variant="headingMd">Re-Tag products</Text>
//                   <Text tone="subdued" variant="bodyMd">
//                     Use the Re-tag button to re-add location tags. Only use this if tags were
//                     overwritten by other apps.
//                   </Text>
//                   <Box paddingBlockStart="300">
//                     <Button onClick={handleProductTagSync} loading={loadingTag}>Retag Sync</Button>
//                   </Box>
//                 </Box>
//               </BlockStack>
//               </div>
//             </Card>
//             {/* AUTO Metafields */}
//             <Card roundedAbove="sm" gap="400">
//                 <InlineStack align="end" gap="300">
//                   <Badge tone={metafieldEnabled ? "success" : "critical"}>
//                     {metafieldEnabled ? "Enabled" : "Disabled"}
//                   </Badge>

//                   <Button
//                     onClick={() => setMetafieldEnabled(!metafieldEnabled)}
//                     variant="primary"
//                     tone="info"
//                   >
//                     {metafieldEnabled ? "Disable Metafields" : "Enable Metafields"}
//                   </Button>
//                 </InlineStack>
//                   <div
//                     style={{
//                       opacity: metafieldEnabled ? 1 : 0.4,
//                       pointerEvents: metafieldEnabled ? "auto" : "none",
//                       filter: metafieldEnabled ? "none" : "grayscale(80%)", 
//                       transition: "0.2s ease",
//                     }}
//                   >
//               <BlockStack gap="500">
//                 <Box padding="400">
//                   <Text as="h2" variant="headingMd">Auto Metafields</Text>
//                   <Text tone="subdued" variant="bodyMd">
//                     Disabling will remove location metafields from all active products
//                     in the online sales channel
//                   </Text>
//                 </Box>
//                 <Divider />
//                 {/* AUTO METAFIELDS ROW */}
//                 <Box padding="400"
//                   style={{
//                     border: "1px solid #E1E3E5",
//                     borderRadius: "12px",
//                     padding: "12px 16px",
//                     background: "#fff",
//                     display: "inline-block",
//                   }}
//                 >
//                   <InlineStack align="space-between" blockAlign="center">
//                     <InlineStack gap="300" blockAlign="center">
//                       <Text as="h3" variant="headingMd">Product Auto Metafields</Text>
                      
//                     </InlineStack>
//                      <Button onClick={handleVariantLocationSync} loading={loadingVariant} primary>Sync Auto Metafields</Button>
//                   </InlineStack>
//                 </Box>
//                 {/* RETAG PRODUCTS */}
//                 <Box padding="400">
//                   <Text as="h3" variant="headingMd">Re-Metafields products</Text>
//                   <Text tone="subdued" variant="bodyMd">
//                     Use the Re-create Metafields button to re-add location metafields. Only use this if
//                     metafields were overwritten by other apps.
//                   </Text>
//                   <Box paddingBlockStart="300">
//                     <Button onClick={handleVariantLocationSync} loading={loadingVariant}>ReCreate Metafields</Button>
//                   </Box>
//                 </Box>
//               </BlockStack>
//               </div>
//             </Card>
//             {/* Result Output */}
//             {result && (
//               <Card>
//                 <Box padding="400">
//                   <pre style={{ marginTop: 20, background: "#f4f4f4", padding: 10 }}>
//                     {JSON.stringify(result, null, 2)}
//                   </pre>
//                 </Box>
//               </Card>
//             )}
//           </BlockStack>
//         </Layout.Section>
//       </Layout>
//     </Page>
//   );
// }


