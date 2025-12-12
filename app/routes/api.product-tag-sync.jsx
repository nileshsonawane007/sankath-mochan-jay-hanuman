import { json } from "@remix-run/node";
import { authenticate } from "../shopify.server.js";
import { addTagQueue } from "../utils/worker.js";

export const action = async ({ request }) => {
  const { admin, session } = await authenticate.admin(request);
  const { shop, accessToken } = session;
  console.log("Shop---:", shop);
  console.log("Access Token----:", accessToken);
  console.log("Authenticated admin for product tag sync.");

  // Paginate all products and enqueue batches to addTagQueue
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
              tags
              title
              variants(first: 250) {
                edges {
                  node {
                    id
                    title
                    inventoryItem { id }
                  }
                }
              }
            }
          }
        }
      }
    `;

    const res = await admin.graphql(getProductsQuery, { variables: { cursor } });
    const jsonRes = await res.json();
    const edges = jsonRes?.data?.products?.edges || [];

    if (edges.length > 0) {
      // enqueue this page of products to the addTagQueue
      await addTagQueue.add('addTagJob', { products: edges, shop, accessToken });
      queuedJobs += 1;
      totalProducts += edges.length;
    }

    hasNextPage = jsonRes.data.products.pageInfo.hasNextPage;
    cursor = hasNextPage ? jsonRes.data.products.pageInfo.endCursor : null;
  }

  return json({
    message: "Products queued for re-tagging.",
    totalProducts,
    queuedJobs,
  });
};
