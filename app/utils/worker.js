import { Queue, Worker } from 'bullmq';
import IORedis from 'ioredis';
import { createBullBoard } from '@bull-board/api';
import { BullMQAdapter } from '@bull-board/api/bullMQAdapter';
import { ExpressAdapter } from '@bull-board/express';
import express from 'express';
import expressBasicAuth from 'express-basic-auth';

// Create a Redis connection used by both Queue and Worker
const connection = new IORedis({ maxRetriesPerRequest: null });

// Create and export a Queue so other modules can add jobs
export const ProductTagSyncQueue = new Queue('tagsSync', { connection });
export const ProductMetafieldSyncQueue = new Queue('metafieldSync', { connection });

// Create a Queue instance for add product tags (bulk product processor)
export const addTagQueue = new Queue('addTagQueue', { connection });

// create addMetafieldQueue and worker that forwards 250-product batches into metafieldSync
export const addMetafieldQueue = new Queue('addMetafieldQueue', { connection });

// Ensure addMetafieldWorker is defined so listeners below do not reference an undefined variable
export const addMetafieldWorker = new Worker(
  'addMetafieldQueue',
  async job => {
    console.log(`addMetafieldQueue processing job ${job.id} - forwarding batch to metafieldSync`);
    const products = job.data.products || [];
    const shop = job.data.shop;
    const accessToken = job.data.accessToken;

    if (!Array.isArray(products) || products.length === 0) {
      console.warn('addMetafieldWorker: no products to process');
      return 'no-products';
    }

    try {
      await ProductMetafieldSyncQueue.add('product-metafield-batch-sync', { products, shop, accessToken });
      return 'enqueued-batch-to-metafieldSync';
    } catch (err) {
      console.error('addMetafieldWorker failed to enqueue batch to metafieldSync', err);
      throw err;
    }
  },
  { connection },
);

addMetafieldWorker.on('completed', job => {
  console.log(`addMetafieldQueue job ${job.id} completed`);
});
addMetafieldWorker.on('failed', (job, err) => {
  console.error(`addMetafieldQueue job ${job?.id} failed with error ${err?.message}`);
});

export async function addJobs() {
  // Example jobs from the guide
  await ProductTagSyncQueue.add('myJobName', { foo: 'bar' });
  await ProductTagSyncQueue.add('myJobName', { qux: 'baz' });
  await ProductMetafieldSyncQueue.add('myJobName', { foo: 'bar' });
  await ProductMetafieldSyncQueue.add('myJobName', { qux: 'baz' });
}

// Create Workers to process jobs from the queues
export const tagsWorker = new Worker(
  'tagsSync',
  async job => {
    try {
      // Support both single-product jobs ({ product }) and batch jobs ({ products })
      const shop = job.data.shop;
      const accessToken = job.data.accessToken;

      const processSingleProduct = async rawProduct => {
        const product = rawProduct?.node ? rawProduct.node : rawProduct;
        if (!product) return { skipped: true };

        const locationNames = new Set();
        const variants = product.variants?.edges || [];

        for (const variantEdge of variants) {
          const inventoryItemIdRaw = variantEdge.node.inventoryItem?.id;
          if (!inventoryItemIdRaw) continue;
          const inventory_item_id = inventoryItemIdRaw.split('/').pop();

          try {
            const url = `https://${shop}/admin/api/2025-10/inventory_levels.json?inventory_item_ids=${inventory_item_id}`;
            const inventory_response = await fetch(url, {
              method: 'GET',
              headers: { 'X-Shopify-Access-Token': accessToken, 'Content-Type': 'application/json' },
            });
            const fetchinventory = await inventory_response.json();
            const inventory_levels = Array.isArray(fetchinventory.inventory_levels) ? fetchinventory.inventory_levels : fetchinventory?.inventory_levels || [];

            for (const inventory_level of inventory_levels) {
              const available = inventory_level.available;
              const location_id = inventory_level.location_id;
              if (!location_id) continue;

              // only include location names for available stock (>0)
              if (available > 0) {
                const location_query = `query($id: ID!) { location(id: $id) { id name } }`;
                const locationresponse = await fetch(`https://${shop}/admin/api/2025-10/graphql.json`, {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json', 'X-Shopify-Access-Token': accessToken },
                  body: JSON.stringify({ query: location_query, variables: { id: `gid://shopify/Location/${location_id}` } }),
                });
                const locationJson = await locationresponse.json();
                const location_name = locationJson?.data?.location?.name;
                if (location_name) locationNames.add(location_name);
              }
            }
          } catch (err) {
            console.error('tagsWorker: failed fetching inventory levels for variant', variantEdge.node?.id, err);
          }
        }

        const existingTags = Array.isArray(product.tags) ? product.tags : [];
        // Preserve non-location tags and add current location names
        const nonLocationTags = existingTags.filter(tag => !locationNames.has(tag));
        const tags = Array.from(new Set([...nonLocationTags, ...Array.from(locationNames)]));

        // Apply tags via GraphQL productUpdate
        const productUpdateMutation = `mutation ProductUpdate($id: ID!, $tags: [String!]) { productUpdate(product: {id: $id, tags: $tags}) { product { id tags title } userErrors { field message } } }`;

        const response = await fetch(`https://${shop}/admin/api/2025-10/graphql.json`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Shopify-Access-Token': accessToken,
          },
          body: JSON.stringify({ query: productUpdateMutation, variables: { id: product.id, tags } }),
        });

        const resJson = await response.json();
        const newProduct = resJson?.data?.productUpdate?.product;
        console.log(`tagsWorker: Updated product ${newProduct?.title || product.title} (${product.id}) with tags:`, tags);
        return { result: resJson };
      };

      // Determine whether this job is a batch or a single product
      if (Array.isArray(job.data.products)) {
        const results = [];
        for (const rawProduct of job.data.products) {
          const r = await processSingleProduct(rawProduct);
          results.push(r);
        }
        return { results };
      } else if (job.data.product) {
        return await processSingleProduct(job.data.product);
      } else {
        console.error('tagsWorker: job has neither products nor product');
        return { skipped: true };
      }
    } catch (err) {
      console.error('tagsWorker error', err);
      throw err;
    }
  },
  { connection },
);

export const metafieldWorker = new Worker(
  'metafieldSync',
  async job => {
    const { shop, accessToken } = job.data || {};
    if (!shop || !accessToken) {
      console.error('metafieldWorker: missing shop or accessToken', { shop: !!shop, accessToken: !!accessToken });
      return { skipped: true };
    }

    const setMetafieldForVariant = async (variantId, variantTitle) => {
      try {
        // Fetch inventory levels for the variant's inventory item using inventory_levels endpoint
        // If variantId is a gid like 'gid://shopify/ProductVariant/123', we need inventory_item id — try GraphQL if necessary
        // First attempt: call the variant query to get inventoryItem.id
        const variantQuery = `query($id: ID!) { productVariant(id: $id) { inventoryItem { id } } }`;
        const vr = await fetch(`https://${shop}/admin/api/2025-10/graphql.json`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Shopify-Access-Token': accessToken },
          body: JSON.stringify({ query: variantQuery, variables: { id: variantId } }),
        });
        const vrJson = await vr.json();
        const invItemGid = vrJson?.data?.productVariant?.inventoryItem?.id;
        if (!invItemGid) {
          console.warn('metafieldWorker: inventoryItem not found for variant', variantId);
        }
        const inventory_item_id = invItemGid?.split('/').pop();

        const locationNames = [];
        if (inventory_item_id) {
          const url = `https://${shop}/admin/api/2025-10/inventory_levels.json?inventory_item_ids=${inventory_item_id}`;
          const inventory_response = await fetch(url, {
            method: 'GET',
            headers: { 'X-Shopify-Access-Token': accessToken, 'Content-Type': 'application/json' },
          });
          const fetchinventory = await inventory_response.json();
          const inventory_levels = Array.isArray(fetchinventory.inventory_levels) ? fetchinventory.inventory_levels : fetchinventory?.inventory_levels || [];
          for (const inventory_level of inventory_levels) {
            const location_id = inventory_level.location_id;
            if (!location_id) continue;
            if ((inventory_level.available || 0) > 0) {
              const location_query = `query($id: ID!) { location(id: $id) { name } }`;
              const locationresponse = await fetch(`https://${shop}/admin/api/2025-10/graphql.json`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'X-Shopify-Access-Token': accessToken },
                body: JSON.stringify({ query: location_query, variables: { id: `gid://shopify/Location/${location_id}` } }),
              });
              const locationJson = await locationresponse.json();
              const location_name = locationJson?.data?.location?.name;
              if (location_name) locationNames.push(location_name);
            }
          }
        }

        const setMetafieldMutation = `mutation SetVariantMetafield($ownerId: ID!, $value: String!) { metafieldsSet(metafields: [{ ownerId: $ownerId, namespace: "custom", key: "new-variant-locations", type: "list.single_line_text_field", value: $value }]) { metafields { id key value } userErrors { message } } }`;
        const metaRes = await fetch(`https://${shop}/admin/api/2025-10/graphql.json`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Shopify-Access-Token': accessToken },
          body: JSON.stringify({ query: setMetafieldMutation, variables: { ownerId: variantId, value: JSON.stringify(locationNames) } }),
        });
        const metaJson = await metaRes.json();
        return { variant: variantTitle, id: variantId, locations: locationNames, metafield: metaJson.data?.metafieldsSet, errors: metaJson.data?.metafieldsSet?.userErrors || null };
      } catch (err) {
        console.error('metafieldWorker: failed processing variant', variantId, err);
        return { variant: variantTitle, id: variantId, error: err?.message || String(err) };
      }
    };

    // If job contains a batch of products (from addMetafieldQueue), process each product and its variants
    if (Array.isArray(job.data.products) && job.data.products.length > 0) {
      const results = [];
      for (const rawProduct of job.data.products) {
        const product = rawProduct?.node ? rawProduct.node : rawProduct;
        const variants = product.variants?.edges || [];
        for (const variantEdge of variants) {
          const vid = variantEdge.node?.id;
          const vtitle = variantEdge.node?.title || '';
          if (!vid) continue;
          const r = await setMetafieldForVariant(vid, vtitle);
          results.push(r);
        }
      }
      return { message: 'Metafields processed for batch', totalProcessed: results.length, results };
    }

    // Fallback: if no products array, paginate all variants (existing behavior)
    const allVariants = [];
    let hasNext = true;
    let cursor = null;
    try {
      while (hasNext) {
        const getVariantsQuery = `query GetVariants($cursor: String) { productVariants(first: 250, after: $cursor) { pageInfo { hasNextPage endCursor } edges { cursor node { id title } } } }`;
        const res = await fetch(`https://${shop}/admin/api/2025-10/graphql.json`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Shopify-Access-Token': accessToken },
          body: JSON.stringify({ query: getVariantsQuery, variables: { cursor } }),
        });
        const json = await res.json();
        const edges = json?.data?.productVariants?.edges || [];
        edges.forEach(e => allVariants.push(e.node));
        hasNext = json?.data?.productVariants?.pageInfo?.hasNextPage || false;
        cursor = hasNext ? json.data.productVariants.pageInfo.endCursor : null;
      }
    } catch (err) {
      console.error('metafieldWorker: failed to paginate variants', err);
      throw err;
    }

    const results = [];
    for (const variant of allVariants) {
      const r = await setMetafieldForVariant(variant.id, variant.title);
      results.push(r);
    }

    return { message: 'Metafields processed for all variants', totalVariants: allVariants.length, results };
  },
  { connection, concurrency: 5 },
);

export const addTagWorker = new Worker(
  'addTagQueue',
  async job => {
    console.log(`addTagQueue processing job ${job.id} - forwarding batch to tagsSync`);
    const products = job.data.products || [];
    const shop = job.data.shop;
    const accessToken = job.data.accessToken;

    if (!Array.isArray(products) || products.length === 0) {
      console.warn('addTagWorker: no products to process');
      return 'no-products';
    }

    try {
      // Enqueue the entire batch as a single tagsSync job
      await ProductTagSyncQueue.add('product-tag-batch-sync', { products, shop, accessToken });
      return 'enqueued-batch-to-tagsSync';
    } catch (err) {
      console.error('addTagWorker failed to enqueue batch to tagsSync', err);
      throw err;
    }
  },
  { connection },
);

addMetafieldWorker.on('completed', job => {
  console.log(`addMetafieldQueue job ${job.id} completed`);
});
addMetafieldWorker.on('failed', (job, err) => {
  console.error(`addMetafieldQueue job ${job?.id} failed with error ${err?.message}`);
});

// Attach listeners for completed and failed jobs
tagsWorker.on('completed', job => {
  console.log(`${job.id} has completed!`);
});

tagsWorker.on('failed', (job, err) => {
  console.log(`${job?.id} has failed with ${err?.message}`);
});

metafieldWorker.on('completed', job => {
  console.log(`metafield ${job.id} has completed!`);
});

metafieldWorker.on('failed', (job, err) => {
  console.log(`metafield ${job?.id} has failed with ${err?.message}`);
});

addTagWorker.on('completed', job => {
  console.log(`addTagQueue job ${job.id} completed`);
});

addTagWorker.on('failed', (job, err) => {
  console.error(`addTagQueue job ${job?.id} failed with error ${err?.message}`);
});

// Optional: Set up Bull Board for monitoring
const app = express();
const serverAdapter = new ExpressAdapter();
serverAdapter.setBasePath('/admin/queues');

createBullBoard({
  queues: [
    new BullMQAdapter(ProductTagSyncQueue),
    new BullMQAdapter(ProductMetafieldSyncQueue),
    new BullMQAdapter(addTagQueue),
    new BullMQAdapter(addMetafieldQueue),
  ],
  serverAdapter,
});

// Basic auth for the UI — using fixed credentials (no env vars)
const uiUser = 'admin';
const uiPass = 'password';

// Fixed UI port (do not read from env)
const port = 3007;

app.use(
  '/admin/queues',
  expressBasicAuth({
    users: { [uiUser]: uiPass },
    challenge: true,
  }),
  serverAdapter.getRouter(),
);

app.listen(port, () => {
  console.log(`Bull Board is running on http://localhost:${port}/admin/queues`);
});

// Graceful shutdown
async function shutdown() {
  try {
    console.log('Shutting down workers, queues and Redis connection...');
    await tagsWorker.close();
    await metafieldWorker.close();
    await addMetafieldWorker.close();
    await addTagWorker.close();
    await ProductTagSyncQueue.close();
    await ProductMetafieldSyncQueue.close();
    await addTagQueue.close();
    await addMetafieldQueue.close();
    await connection.quit();
    process.exit(0);
  } catch (err) {
    console.error('Error during shutdown', err);
    process.exit(1);
  }
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);