// app/routes/api.theme-check.js
import { json } from "@remix-run/node";
import { authenticate } from "../shopify.server.js";

export async function loader({ request }) {
  const { admin } = await authenticate.admin(request);

  try {
    const query = `
      query GetThemes {
        themes(first: 10) {
          edges {
            node {
              id
              name
              role
              createdAt
              updatedAt
            }
          }
        }
      }
    `;
    const response = await admin.graphql(query);
    const data = await response.json();

    const themes = data?.data?.themes?.edges?.map(({ node }) => ({
      id: node.id,
      name: node.name,
      role: node.role,
      createdAt: node.createdAt,
      updatedAt: node.updatedAt,
      label: node.role === "MAIN" ? "Live Theme" : "Unpublished Theme",
    })) || [];
    // console.log("Fetched themes:", themes);

    return json({ success: true, themes });
  } catch (error) {
    console.error("Error fetching themes:", error);
    return json({ success: false, error: error.message });
  }
}
