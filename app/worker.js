import { Queue, Worker } from 'bullmq';
import express from 'express';
import { createBullBoard, BullMQAdapter } from '@bull-board/api';
import { ExpressAdapter } from '@bull-board/express';


import expressBasicAuth from 'express-basic-auth';
import { connection, defaultJobOptions } from './redisConfig.js';
import logger from './log.server.js';
import prisma from './db.server.js';

// Helper function to handle Shopify API rate limits
async function handleRateLimit(response, isHighCostOperation = false) {
    // Skip if no throttle data
    if (!response?.extensions?.cost?.throttleStatus) return Promise.resolve();
    
    const ts = response.extensions.cost.throttleStatus;
    const cost = response.extensions.cost.actualQueryCost || 1;
    const available = ts.currentlyAvailable;
    const restoreRate = ts.restoreRate || 50;
    const maxAvailable = ts.maximumAvailable;
    const percentAvailable = (available / maxAvailable) * 100;
    
    // Calculate operations remaining
    const opsRemaining = Math.floor(available / cost);
    
    // Dynamic wait time calculation based on available tokens percentage and operations remaining
    let waitTime = 0;
    
     if (percentAvailable < 5 || opsRemaining < 5) {
      waitTime = isHighCostOperation ? 15000 : 10000; // 6-8 seconds
      
    // Caution level - getting low (below 10%)
    } else if (percentAvailable < 10 || opsRemaining < 10) {
      waitTime = isHighCostOperation ? 10000 : 7000; // 5-6 seconds
      
    // Normal operation - still need some caution (below 20%)
    } else if (percentAvailable < 20) {
      waitTime = isHighCostOperation ? 7000 : 4000; // 4-5 seconds
    }
    
    console.log(`Rate limit miss: ${available}/${maxAvailable} (${percentAvailable.toFixed(1)}%), ${opsRemaining} ops left. Cost: ${cost}, Restore: ${restoreRate}/s. Waiting ${waitTime/1000}s`);
    // Skip if no wait needed
    if (waitTime === 0) return Promise.resolve();
    
    // Log and wait
    console.log(`Rate limit hit: ${available}/${maxAvailable} (${percentAvailable.toFixed(1)}%), ${opsRemaining} ops left. Cost: ${cost}, Restore: ${restoreRate}/s. Waiting ${waitTime/1000}s`);
    return new Promise(resolve => setTimeout(resolve, waitTime));
  }

// Tag Queue for Product Update
const addTagQueueProductUpdate = new Queue('addTagQueueProductUpdate', { connection });
const addTagWorkerProductUpdate = new Worker('addTagQueueProductUpdate', async job => {
    const product_id = job.data.product_id;
    const variants = job.data.variants;
    const tagsArray = job.data.tagsArray;
    const shop = job.data.shop;
    const accessToken = job.data.accessToken;
    for (const variant of variants) {
        const location_name_arr = [];
        var inventory_item_id = variant.inventory_item_id;
        var variant_id = variant.admin_graphql_api_id;
        const url = `https://${shop}/admin/api/2025-10/inventory_levels.json?inventory_item_ids=${inventory_item_id}`;
        const inventory_response = await fetch(url, {
            method: 'GET',
            headers: { "X-Shopify-Access-Token": accessToken, "Content-Type": "application/json", },
        });
        const fetchinventory = await inventory_response.json();
        await handleRateLimit(fetchinventory);
        const inventory_levels = fetchinventory?.inventory_levels || [];
        if (Array.isArray(inventory_levels)) {
            for (const inventory_level of inventory_levels) {
                const location_id = inventory_level.location_id;
                const location_query = `
                    query($id: ID!) {
                        location(id: $id) {
                            id
                            name
                            address {
                                formatted
                            }
                        }
                    }
                `;
                const locations_response = await fetch(`https://${shop}/admin/api/2025-10/graphql.json`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json', 'X-Shopify-Access-Token': accessToken, },
                    body: JSON.stringify({
                        query: location_query,
                        variables: {
                            id: `gid://shopify/Location/${location_id}`,
                        },
                    }),
                });
                const location = await locations_response.json();
                await handleRateLimit(location);
                const location_name = location.data.location.name;
                const available = inventory_level.available;
                location_name_arr.push(location_name);

                //this code for add location tag in product
                // if ((!tagsArray || tagsArray.length === 0) || !tagsArray.includes(location_name)) {
                if (!tagsArray || tagsArray.length === 0) {
                    if (available > 0) {
                        const add_tag_mutation = `
                                mutation addTags($id: ID!, $tags: [String!]!) {
                                    tagsAdd(id: $id, tags: $tags) {
                                        node {
                                            id
                                        }
                                        userErrors {
                                            message
                                        }
                                    }
                                }
                            `;
                        const addTagResponse = await fetch(`https://${shop}/admin/api/2025-10/graphql.json`, {
                            method: "POST",
                            headers: {
                                "Content-Type": "application/json",
                                "X-Shopify-Access-Token": accessToken,
                            },
                            body: JSON.stringify({ query: add_tag_mutation, variables: { id: product_id, tags: [location_name] } }),
                        });
                        const addtag = await addTagResponse.json();
                        await handleRateLimit(addtag);
                    } else {
                        const remove_tag_mutation = `
                                mutation removeTags($id: ID!, $tags: [String!]!) {
                                    tagsRemove(id: $id, tags: $tags) {
                                        node {
                                            id
                                        }
                                        userErrors {
                                            message
                                        }
                                    }
                                }
                            `;
                        const removeTagResponse = await fetch(`https://${shop}/admin/api/2025-10/graphql.json`, {
                            method: "POST",
                            headers: {
                                "Content-Type": "application/json",
                                "X-Shopify-Access-Token": accessToken,
                            },
                            body: JSON.stringify({ query: remove_tag_mutation, variables: { id: product_id, tags: [location_name] } }),
                        });
                        const removetag = await removeTagResponse.json();
                        await handleRateLimit(removetag);
                    }
                }
            }
        } else {
            console.log(`No inventory levels found for item ${inventory_item_id}`);
        }
    }
    return "Job Successfully run for add tag from product update";
}, { 
    connection: connection,
    concurrency: 50,
    ...defaultJobOptions
});
addTagWorkerProductUpdate.on('completed', job => {
    // console.log(`Job ${job.id} has been completed`);
});
addTagWorkerProductUpdate.on('failed', (job, err) => {
    console.error(`Job ${job?.id} has failed with error ${err.message}`);
});


// Metafield Queue for Product Update
const addMetafieldQueueProductUpdate = new Queue('addMetafieldQueueProductUpdate', { connection });
const addMetafieldWorkerProductUpdate = new Worker('addMetafieldQueueProductUpdate', async job => {
    const product_id = job.data.product_id;
    const variants = job.data.variants;
    const shop = job.data.shop;
    const accessToken = job.data.accessToken;

    for (const variant of variants) {
        const location_name_arr = [];
        var inventory_item_id = variant.inventory_item_id;
        var variant_id = variant.admin_graphql_api_id;
        const url = `https://${shop}/admin/api/2025-10/inventory_levels.json?inventory_item_ids=${inventory_item_id}`;
        const inventory_response = await fetch(url, {
            method: 'GET',
            headers: { "X-Shopify-Access-Token": accessToken, "Content-Type": "application/json", },
        });
        const fetchinventory = await inventory_response.json();
        await handleRateLimit(fetchinventory);
        const inventory_levels = fetchinventory?.inventory_levels || [];
        if (Array.isArray(inventory_levels)) {
            for (const inventory_level of inventory_levels) {
                const location_id = inventory_level.location_id;
                const location_query = `
                query($id: ID!) {
                    location(id: $id) {
                        id
                        name
                        address {
                            formatted
                        }
                    }
                }
            `;
                const locations_response = await fetch(`https://${shop}/admin/api/2025-10/graphql.json`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json', 'X-Shopify-Access-Token': accessToken, },
                    body: JSON.stringify({
                        query: location_query,
                        variables: {
                            id: `gid://shopify/Location/${location_id}`,
                        },
                    }),
                });
                const location = await locations_response.json();
                await handleRateLimit(location);
                const location_name = location.data.location.name;
                const available = inventory_level.available;
                location_name_arr.push({ location_name: location_name, available: available });
            }
        } else {
            console.log(`No inventory levels found for item ${inventory_item_id}`);
        }
        const metafield_query = `
            query getVariantMetafield($id: ID!) {
                productVariant(id: $id) {
                    metafields(first: 100) {
                        edges {
                            node {
                                id
                                key
                                value
                                namespace
                            }
                        }
                    }
                }
            }
        `;
        const metafield_response = await fetch(`https://${shop}/admin/api/2025-10/graphql.json`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'X-Shopify-Access-Token': accessToken, },
            body: JSON.stringify({ query: metafield_query, variables: { id: variant_id, }, }),
        });
        const fetchmetafield = await metafield_response.json();
        await handleRateLimit(fetchmetafield);
        const metafields = fetchmetafield.data?.productVariant?.metafields?.edges || [];
        let metafield_id = '';
        var meta_value = [];
        var check_meta_value = [];
        var metakey = 'inventory_location';
        if (shop === "varouj.myshopify.com") {
            metakey = 'inventory_location_techs';
        }
        for (const metafield of metafields) {
            if (metafield.node.key === 'inventory_location' || metafield.node.key === "inventory_location_techs") {
                metafield_id = metafield.node.id;
                meta_value = JSON.parse(metafield.node.value);
                check_meta_value = JSON.parse(metafield.node.value);
            }
        }

        location_name_arr.forEach(async location => {
            if (location.available > 0) {
                const isPresent = meta_value.some(meta => meta === location.location_name);
                if (!isPresent) {
                    meta_value.push(location.location_name);
                }
            } else {
                const isPresent = meta_value.some(meta => meta === location.location_name);
                if (isPresent) {
                    meta_value = meta_value.filter(meta => meta !== location.location_name);
                }
            }
        });

        if (JSON.stringify(check_meta_value) !== JSON.stringify(meta_value)) {
            const add_metafield_mutation = `
                        mutation MetafieldsSet($metafields: [MetafieldsSetInput!]!) {
                            metafieldsSet(metafields: $metafields) {
                            metafields {
                                key
                                namespace
                                value
                                createdAt
                                updatedAt
                            }
                            userErrors {
                                field
                                message
                                code
                            }
                            }
                        }`;
            const metafields_var = [{
                key: metakey,
                namespace: "multilocation_app",
                ownerId: variant_id,
                type: "list.single_line_text_field",
                value: JSON.stringify(meta_value),
            }]

            const addMetafieldResponse = await fetch(`https://${shop}/admin/api/2025-10/graphql.json`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "X-Shopify-Access-Token": accessToken,
                },
                body: JSON.stringify({ query: add_metafield_mutation, variables: { metafields: metafields_var, }, }),
            });
            const addmetafield = await addMetafieldResponse.json();
            await handleRateLimit(addmetafield);
        }
    }
    return "Job Successfully run for add location metafield from product update";
}, { 
    connection: connection,
    concurrency: 50,
    ...defaultJobOptions
});
addMetafieldWorkerProductUpdate.on('completed', job => {
    // console.log(`Job ${job.id} has been completed`);
});
addMetafieldWorkerProductUpdate.on('failed', (job, err) => {
    console.error(`Job ${job?.id} has failed with error ${err.message}`);
});

const serverAdapter = new ExpressAdapter();
serverAdapter.setBasePath('/admin/queues');

createBullBoard({
    queues: [
        new BullMQAdapter(addTagQueueProductUpdate),
        new BullMQAdapter(addMetafieldQueueProductUpdate),
    ],
    serverAdapter: serverAdapter,
});

const app = express();

// Add basic authentication middleware before mounting the router
app.use('/admin/queues', expressBasicAuth({
    users: {
        'bulladmin1': 'iAnIstenTRAp1' 
    },
    challenge: true, // Will prompt for credentials
    realm: 'BullMQ Dashboard'
}));

app.use('/admin/queues', serverAdapter.getRouter());

app.listen(3002, () => {
    console.log('Bull Board is running on port 3002');
});