import { authenticate } from "../shopify.server.js";
import prisma from "../db.server.js";

/* -------------------- ACTION FUNCTION -------------------- */
export const action = async ({ request }) => {
  try {
    const { session } = await authenticate.admin(request);
    const shopDomain = session.shop;

    const formData = await request.formData();
    const actionType = formData.get("action");
    const stepType = formData.get("stepType");
    const isCompleted = formData.get("isCompleted") === "true";
    const themeId = formData.get("themeId");

    if (actionType !== "updateProgress") {
      return new Response(JSON.stringify({ error: "Invalid action" }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      });
    }

    const updateData = {};
    switch (stepType) {
      case "theme":
        updateData.themeCompleted = isCompleted;
        if (themeId) updateData.selectedThemeId = themeId;
        break;
      case "appEmbed":
        updateData.appEmbedCompleted = isCompleted;
        break;
      case "appBlock":
        updateData.appBlockCompleted = isCompleted;
        break;
      case "widget":
        updateData.widgetCompleted = isCompleted;
        break;
    }

    await prisma.setupProgress.upsert({
      where: { shopDomain },
      update: updateData,
      create: { shopDomain, ...updateData },
    });

    return new Response(JSON.stringify({ success: true }), {
      headers: { "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("Error in action:", error);
    return new Response(
      JSON.stringify({ error: error.message || "Unknown error" }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
};

/* -------------------- LOADER FUNCTION -------------------- */
export const loader = async ({ request }) => {
  try {
    const url = new URL(request.url);
    let shop = url.searchParams.get("shop");
    const requestedThemeId = url.searchParams.get("themeId");

    // Get shop from session if not passed
    if (!shop) {
      const sessionRecord = await prisma.session.findFirst({
        where: { isOnline: false },
        orderBy: { expires: "desc" },
      });
      shop = sessionRecord?.shop;
    }

    if (!shop) throw new Error("Shop not found");

    // Get access token
    const sessionData = await prisma.session.findFirst({
      where: { shop, isOnline: false },
    });
    const accessToken = sessionData?.accessToken;
    if (!accessToken) throw new Error("No session token found");

    // GraphQL helper
    const shopifyFetch = async (query, variables = {}) =>
      fetch(`https://${shop}/admin/api/2024-10/graphql.json`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Shopify-Access-Token": accessToken,
        },
        body: JSON.stringify({ query, variables }),
      }).then((res) => res.json());

    // Get all themes
    const themesQuery = `
      query {
        themes(first: 10) {
          edges { node { id name role } }
        }
      }
    `;
    const themesData = await shopifyFetch(themesQuery);
    const themes = themesData?.data?.themes?.edges || [];

    const checkThemeForEmbed = async (themeId, themeName) => {
      const fileQuery = `
        query($id: ID!) {
          theme(id: $id) {
            files(filenames: ["config/settings_data.json"]) {
              nodes {
                body {
                  ... on OnlineStoreThemeFileBodyText { content }
                  ... on OnlineStoreThemeFileBodyBase64 { contentBase64 }
                }
              }
            }
          }
        }
      `;
      const data = await shopifyFetch(fileQuery, { id: themeId });
      const file = data?.data?.theme?.files?.nodes?.[0];
      if (!file) return { isAppEmbedActive: false };

      let content =
        file.body.content ||
        Buffer.from(file.body.contentBase64 || "", "base64").toString("utf-8");

      content = content.replace(/\/\*[\s\S]*?\*\//g, "").trim();

      try {
        const json = JSON.parse(content);
        const blocks = json?.current?.blocks || {};
        const targetBlock =
          "shopify://apps/multilocation-app/blocks/multi-inventory/019a6ca9-490b-7b73-9d76-1da0a4ed55fa";

        const found = Object.values(blocks).find(
          (block) => block?.type === targetBlock
        );
        return { isAppEmbedActive: found ? !found.disabled : false };
      } catch {
        return { isAppEmbedActive: false };
      }
    };

    // Handle single theme check
    if (requestedThemeId) {
      const themeGID = `gid://shopify/OnlineStoreTheme/${requestedThemeId}`;
      const themeName =
        themes.find((t) => t.node.id === themeGID)?.node.name || "Unknown Theme";
      const { isAppEmbedActive } = await checkThemeForEmbed(
        themeGID,
        themeName
      );

      await prisma.appEmbedStatus.upsert({
        where: { shopDomain_themeId: { shopDomain: shop, themeId: requestedThemeId } },
        update: { isActive: isAppEmbedActive, updatedAt: new Date() },
        create: { shopDomain: shop, themeId: requestedThemeId, themeName, isActive: isAppEmbedActive },
      });

      return new Response(
        JSON.stringify({ themeId: requestedThemeId, isAppEmbedActive }),
        { headers: { "Content-Type": "application/json" } }
      );
    }

    // Handle multiple themes
    const appEmbedStatuses = [];
    for (const { node } of themes) {
      const numericThemeId = node.id.split("/").pop();
      const { isAppEmbedActive } = await checkThemeForEmbed(node.id, node.name);

      await prisma.appEmbedStatus.upsert({
        where: { shopDomain_themeId: { shopDomain: shop, themeId: numericThemeId } },
        update: { isActive: isAppEmbedActive, updatedAt: new Date() },
        create: { shopDomain: shop, themeId: numericThemeId, themeName: node.name, isActive: isAppEmbedActive },
      });

      appEmbedStatuses.push({
        themeId: numericThemeId,
        themeName: node.name,
        isAppEmbedActive,
      });
    }

    return new Response(
      JSON.stringify({ success: true, appEmbedStatuses }),
      { headers: { "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Error checking theme block:", error);
    return new Response(
      JSON.stringify({ error: error.message || "Unknown error" }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
};
