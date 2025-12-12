import { json } from "@remix-run/node";
import { authenticate } from "../shopify.server.js";

export async function action({ request }) {
  try {
    const { admin } = await authenticate.admin(request);
    const { themeId } = await request.json();

    if (!themeId) {
      return json({ success: false, error: "Theme ID is required" });
    }

    // GraphQL query to check if app block exists in product template
    const query = `
      query GetThemeFiles($themeId: ID!) {
        theme(id: $themeId) {
          files(filenames: ["templates/product.json"]) {
            nodes {
              filename
              body {
                ... on OnlineStoreThemeFileBodyText { 
                  content 
                }
              }
            }
          }
        }
      }
    `;

    const variables = {
      themeId: `gid://shopify/OnlineStoreTheme/${themeId}`
    };

    const response = await admin.graphql(query, { variables });
    const data = await response.json();

    if (data.errors) {
      console.error("GraphQL errors:", data.errors);
      return json({ success: false, error: "Failed to fetch theme files" });
    }

    const files = data.data?.theme?.files?.nodes || [];
    const productFile = files.find(file => file.filename === "templates/product.json");

    if (!productFile || !productFile.body?.content) {
      return json({ success: false, error: "Product template not found" });
    }

    // Parse the JSON content and check for app block
    let productTemplate;
    try {
      // Clean the content by removing comments and extra whitespace
      const cleanContent = productFile.body.content
        .replace(/\/\*[\s\S]*?\*\//g, '') // Remove /* */ comments
        .replace(/\/\/.*$/gm, '') // Remove // comments
        .trim();
      
      productTemplate = JSON.parse(cleanContent);
    } catch (parseError) {
      console.error("Failed to parse product template JSON:", parseError);
      // Try to extract JSON from the content using regex
      const jsonMatch = productFile.body.content.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        try {
          productTemplate = JSON.parse(jsonMatch[0]);
        } catch (secondParseError) {
          return json({ success: false, error: "Unable to parse product template" });
        }
      } else {
        return json({ success: false, error: "No valid JSON found in product template" });
      }
    }

    const hasAppBlock = checkForAppBlock(productTemplate);

    return json({ 
      success: true, 
      hasAppBlock,
      themeId 
    });

  } catch (error) {
    console.error("Error checking app block:", error);
    return json({ success: false, error: error.message });
  }
}

function checkForAppBlock(template) {
  // Check in sections for our specific app block
  const appBlockId = "019a6ca9-490b-7b73-9d76-1da0a4ed55fa";
  const appBlockType = "shopify://apps/multilocation-app/blocks/multi-inventory-pdp";
  
  console.log("Searching for app block in template:", JSON.stringify(template, null, 2));
  
  // Look through all sections
  if (template.sections) {
    for (const [sectionKey, section] of Object.entries(template.sections)) {
      console.log(`Checking section: ${sectionKey}`, section);
      
      // Check if this section has blocks
      if (section.blocks) {
        for (const [blockKey, block] of Object.entries(section.blocks)) {
          console.log(`Checking block: ${blockKey}`, block);
          
          // Check if this block is our app block
          if (block.type && (
            block.type.includes(appBlockId) || 
            block.type.includes("multi-inventory-pdp") ||
            block.type.includes("multilocation-app") ||
            blockKey.includes("multilocation") ||
            blockKey.includes("multi_inventory_pdp")
          )) {
            console.log("Found app block!", blockKey, block.type);
            return true;
          }
        }
      }
    }
  }
  
  console.log("App block not found");
  return false;
}
