import { json } from "@remix-run/node";
import { authenticate } from "../shopify.server";
import prisma from '../db.server';


export const action = async ({ request }) => {
    try {
        console.log("in order create webhook");
        const clonedRequest = request.clone();
        // console.log("Cloned request for reading body");
        const rawBody = await clonedRequest.text();
        console.log("Raw body received:", rawBody);
        const parsedBody = JSON.parse(rawBody);
        // console.log("Parsed body:", parsedBody);
        const order_id = parsedBody.id;
        console.log("order_id:", order_id);
        // Authenticate as a fulfillment service using the original request
        const { admin, session } = await authenticate.webhook(request);
        const shop = session.shop;
        const accessToken = session.accessToken;
         console.log("Authenticated webhook for order ID:", order_id);
         console.log("Shop:", shop);
         console.log("Access Token:", accessToken);
        
        // Fetch StockStatusSetting for this shop
        const stockStatusSetting = await prisma.stockStatusSetting.findUnique({
            where: { shopDomain: shop },
        });
        console.log('StockStatusSetting:', stockStatusSetting);
        let isFulfillmentEnabled = false;
        if (stockStatusSetting && stockStatusSetting.fulfillment_settings) {
            try {
                const fulfillmentSettings = typeof stockStatusSetting.fulfillment_settings === 'string'
                    ? JSON.parse(stockStatusSetting.fulfillment_settings)
                    : stockStatusSetting.fulfillment_settings;
                console.log('fulfillmentSettings:', fulfillmentSettings);
                isFulfillmentEnabled = fulfillmentSettings.enabled === true || fulfillmentSettings.enabled === 'true';
                console.log('isFulfillmentEnabled:', isFulfillmentEnabled);
            } catch (e) {
                console.log('Error parsing fulfillment_settings:', e);
            }
        }
        if (!isFulfillmentEnabled) {
            console.log('Fulfilment is not enabled');
            return json({ message: "Fulfilment is not enabled" });
        }

        if (parsedBody.noteAttributes && parsedBody.noteAttributes.length > 0) {
            console.log("has note attribute:");
            // Find the note attribute for mulitis_location_notes
            const mulitisLocationNote = parsedBody.noteAttributes.find(
                (attr) => attr.name === 'mulitis_location_notes'
            );
            if (mulitisLocationNote && mulitisLocationNote.value) {
                // Format: "variantId:locationId, variantId2:locationId2"
                const pairs = mulitisLocationNote.value.split(',').map(s => s.trim());
                // Get line items from the order
                const lineItems = parsedBody.line_items || [];
                for (const pair of pairs) {
                    const [variantId, locationId] = pair.split(':').map(s => s.trim());
                    if (!variantId || !locationId) continue;
                    // Find the line item id for this variant
                    const lineItem = lineItems.find(
                        (item) => String(item.variant_id) === String(variantId)
                    );
                    if (!lineItem) {
                        console.log(`No line item found for variant ${variantId}`);
                        continue;
                    }
                    // Call Shopify Admin API to create fulfillment
                    try {
                        const fulfillmentRes = await admin.rest.request({
                            path: `/orders/${order_id}/fulfillments.json`,
                            method: 'POST',
                            data: {
                                fulfillment: {
                                    location_id: Number(locationId),
                                    line_items: [
                                        {
                                            id: lineItem.id,
                                            quantity: lineItem.quantity
                                        }
                                    ]
                                }
                            },
                            type: 'application/json',
                        });
                        console.log('Fulfillment created:', fulfillmentRes.body);
                    } catch (fulfillmentError) {
                        console.log('Error creating fulfillment:', fulfillmentError);
                    }
                }
            }
        }
        console.log("order create webhook run successfully");
    } catch (error) {
        console.log("Error processing note attributes:", error);
        if (error && error.stack) {
            console.log("Error stack:", error.stack);
        } else {
            console.log("Error stack: not available");
        }
        return json({ message: error?.message || "An unknown error occurred." });
    }
    return json({ message: "Order Created Webhook Received" });
}