import { json } from "@remix-run/node";
import { authenticate } from "../shopify.server.js";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

export async function loader({ request }) {
  try {
    const url = new URL(request.url);
    const productId = url.searchParams.get("productId");
    const variantId = url.searchParams.get("variantId");
    const shopDomain = url.searchParams.get("shop");

    if (!productId)
      return json(
        { success: false, message: "Product ID is required" },
        { status: 400, headers: corsHeaders }
      );

    if (!shopDomain)
      return json(
        { success: false, message: "Shop domain is required" },
        { status: 400, headers: corsHeaders }
      );

    let accessToken;

    // Try Admin-auth first
    try {
      const { session } = await authenticate.admin(request);
      accessToken = session.accessToken;
    } catch {
      // Fallback to DB session
      const prisma = (await import("../db.server.js")).default;

      const sessionRecord = await prisma.session.findFirst({
        where: { shop: shopDomain },
        orderBy: { id: "desc" },
      });

      if (!sessionRecord)
        return json(
          { success: false, message: "No valid session found for shop" },
          { status: 401, headers: corsHeaders }
        );

      if (sessionRecord.expires && new Date() > sessionRecord.expires)
        return json(
          { success: false, message: "Session expired, please re-authenticate" },
          { status: 401, headers: corsHeaders }
        );

      accessToken = sessionRecord.accessToken;
    }

    if (!accessToken)
      return json(
        { success: false, message: "No access token available" },
        { status: 401, headers: corsHeaders }
      );

    // GraphQL query
    const query = `
      query GetProductInventoryAndLocations($productId: ID!) {
        product(id: $productId) {
          id
          title
          variants(first: 10) {
            nodes {
              id
              title
              inventoryItem {
                id
                inventoryLevels(first: 10) {
                  nodes {
                    quantities(names: ["available"]) {
                      name
                      quantity
                    }
                    location {
                      id
                      name
                      address { formatted }
                    }
                  }
                }
              }
            }
          }
        }
      }
    `;

    const response = await fetch(
      `https://${shopDomain}/admin/api/2024-10/graphql.json`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Shopify-Access-Token": accessToken,
        },
        body: JSON.stringify({ query, variables: { productId } }),
      }
    );

    if (!response.ok)
      return json(
        { success: false, message: `API request failed: ${response.status}` },
        { status: response.status, headers: corsHeaders }
      );

    const result = await response.json();

    if (result.errors)
      return json(
        { success: false, message: "GraphQL query failed", errors: result.errors },
        { status: 400, headers: corsHeaders }
      );

    const product = result.data?.product;

    if (!product)
      return json(
        { success: false, message: "Product not found" },
        { status: 404, headers: corsHeaders }
      );

    // Process inventory data
    const inventoryData = {};

    const variants = variantId
      ? product.variants.nodes.filter((v) => v.id === variantId)
      : product.variants.nodes;

    variants.forEach((variant) => {
      const levels = variant.inventoryItem?.inventoryLevels?.nodes || [];

      levels.forEach((level) => {
        const locationId = level.location.id;

        if (!inventoryData[locationId]) {
          inventoryData[locationId] = {
            locationId,
            locationName: level.location.name,
            address: level.location.address?.formatted || "",
            variants: {},
          };
        }

        inventoryData[locationId].variants[variant.id] = {
          variantId: variant.id,
          variantTitle: variant.title,
          quantity:
            level.quantities.find((q) => q.name === "available")?.quantity || 0,
        };
      });
    });

    return json(
      {
        success: true,
        data: {
          product: {
            id: product.id,
            title: product.title,
          },
          inventory: Object.values(inventoryData),
        },
      },
      { headers: corsHeaders }
    );
  } catch (error) {
    return json(
      {
        success: false,
        message: "Internal server error",
        error: error.message,
      },
      { status: 500, headers: corsHeaders }
    );
  }
}
