import { json } from "@remix-run/node";
import { authenticate } from "../shopify.server.js";

export async function loader({ request }) {
  const { session } = await authenticate.admin(request);
  const shopDomain = session.shop;
  const accessToken = session.accessToken;
  // console.log("Fetching locations for shop:", shopDomain);
  // console.log("Using access token:", accessToken);

  const query = `
    query {
      locations(first: 5) {
        edges {
          node {
            id
            name
            address {
              address1
              address2
              city
              province
              provinceCode
              zip
              country
              countryCode
              phone
              formatted
            }
            deactivatable
            fulfillsOnlineOrders
            hasActiveInventory
            isActive
            shipsInventory
            metafields(first: 5) {
              edges {
                node {
                  id
                  namespace
                  key
                  value
                }
              }
            }
            createdAt
            updatedAt
          }
        }
      }
    }
  `;

  try {
    const response = await fetch(`https://${shopDomain}/admin/api/2025-10/graphql.json`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Shopify-Access-Token": accessToken,
      },
      body: JSON.stringify({ query }),
    });
    const result = await response.json();
    return json(result);
  } catch (error) {
    return json({ error: "Error fetching locations" }, { status: 500 });
  }
}
