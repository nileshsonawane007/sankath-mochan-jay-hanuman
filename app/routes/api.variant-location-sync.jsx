import { json } from "@remix-run/node";
import { authenticate } from "../shopify.server.js";
import { addMetafieldQueue } from "../utils/worker.js";

export const action = async ({ request }) => {
  const { admin, session } = await authenticate.admin(request);
  const { shop, accessToken } = session;

  // Ensure metafield definition exists (keep original behavior)
  const checkDefinitionQuery = `
    query MetafieldDefinitionExists {
      metafieldDefinitions(first: 1, namespace: "custom", key: "new-variant-locations", ownerType: PRODUCTVARIANT) {
        edges { node { id name namespace key type { name } } }
      }
    }
  `;
  const checkRes = await admin.graphql(checkDefinitionQuery);
  const checkData = await checkRes.json();
  const existingDef = checkData.data.metafieldDefinitions.edges[0]?.node;

  let defData;
  if (!existingDef) {
    const metafieldDefinitionMutation = `
      mutation CreateVariantMetafieldDefinition {
        metafieldDefinitionCreate(
          definition: {
            name: "My New Variant Locations"
            namespace: "custom"
            key: "new-variant-locations"
            type: "list.single_line_text_field"
            ownerType: PRODUCTVARIANT
          }
        ) {
          createdDefinition { id name namespace key type { name } }
          userErrors { field message }
        }
      }
    `;
    const defRes = await admin.graphql(metafieldDefinitionMutation);
    defData = await defRes.json();
  } else {
    defData = { existingDefinition: existingDef };
  }

  // Paginate products (250 per page) and enqueue each page to addMetafieldQueue
  let totalProducts = 0;
  let queuedJobs = 0;
  let hasNextPage = true;
  let cursor = null;

  while (hasNextPage) {
    const getProductsQuery = `
      query GetProducts($cursor: String) {
        products(first: 250, after: $cursor) {
          pageInfo { hasNextPage endCursor }
          edges {
            cursor
            node {
              id
              title
              variants(first: 250) {
                edges { node { id title inventoryItem { id } } }
              }
            }
          }
        }
      }
    `;

    const res = await admin.graphql(getProductsQuery, { variables: { cursor } });
    const json = await res.json();
    const edges = json?.data?.products?.edges || [];

    if (edges.length > 0) {
      await addMetafieldQueue.add('addMetafieldJob', { products: edges, shop, accessToken });
      queuedJobs += 1;
      totalProducts += edges.length;
    }

    hasNextPage = json.data.products.pageInfo.hasNextPage;
    cursor = hasNextPage ? json.data.products.pageInfo.endCursor : null;
  }

  return json({
    message: "Product pages queued for variant metafield creation.",
    createdDefinition: defData,
    totalProducts,
    queuedJobs,
  });
};
