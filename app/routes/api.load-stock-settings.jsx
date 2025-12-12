import { json } from "@remix-run/node";
import prisma from "../db.server.js";
import { authenticate } from "../shopify.server.js";

export async function loader({ request }) {
  try {
    const { session } = await authenticate.admin(request);
    const shopDomain = session.shop;

    // Find the stock status settings for this shop
    const stockSettings = await prisma.stockStatusSetting.findUnique({
      where: {
        shopDomain: shopDomain,
      },
    });

    if (!stockSettings) {
      return json({
        success: true,
        locationSettings: null,
        message: "No saved settings found",
      });
    }

    return json({
      success: true,
      locationSettings: stockSettings.locationSettings,
      updatedAt: stockSettings.updatedAt,
    });

  } catch (error) {
    console.error("Error loading stock settings:", error);
    return json(
      { 
        error: "Failed to load settings", 
        details: error.message 
      }, 
      { status: 500 }
    );
  }
}
