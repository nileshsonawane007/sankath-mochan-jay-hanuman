import { json } from "@remix-run/node";
import prisma from "../db.server.js";
import { authenticate } from "../shopify.server.js";

export async function action({ request }) {
  try {
    const { session } = await authenticate.admin(request);
    const shopDomain = session.shop;

    if (request.method !== "POST") {
      return json({ error: "Method not allowed" }, { status: 405 });
    }

    const body = await request.json();
    const { locationSettings, fulfillment_settings } = body;

    // Only require locationSettings if it is present in the request
    if (locationSettings !== undefined) {
      // Validate required fields in locationSettings
      const requiredFields = [
        'displayStock', 'showBgColor', 'showInventory', 'showIndicator',
        'inventoryLabel', 'lowThreshold', 'colors', 'statusLabels', 'locations',
        'showLocationAddress', 'showLocationIcon', 'showPhoneNumber', 'showPhoneIcon',
        'showHeader', 'headerTitle', 'headerCollapsible', 'showFooter', 'footerText',
        'hideSoldOutLocations',
        // Add hiddenLocations to required fields
        'hiddenLocations'
      ];
      for (const field of requiredFields) {
        if (locationSettings[field] === undefined) {
          return json({ error: `Missing required field: ${field}` }, { status: 400 });
        }
      }
    }

    // Use upsert to create or update the stock status settings
    const savedSettings = await prisma.stockStatusSetting.upsert({
      where: {
        shopDomain: shopDomain,
      },
      create: {
        shopDomain: shopDomain,
        locationSettings: locationSettings !== undefined ? locationSettings : {},
        fulfillment_settings: fulfillment_settings !== undefined ? fulfillment_settings : undefined,
      },
      update: {
        ...(locationSettings !== undefined ? { locationSettings } : {}),
        ...(fulfillment_settings !== undefined ? { fulfillment_settings } : {}),
      },
    });

    return json({
      success: true,
      message: "Settings saved successfully",
      data: {
        id: savedSettings.id,
        shopDomain: savedSettings.shopDomain,
        locationSettings: savedSettings.locationSettings,
        fulfillment_settings: savedSettings.fulfillment_settings,
        updatedAt: savedSettings.updatedAt,
      },
    });

  } catch (error) {
    console.error("Error saving stock settings:", error);
    return json(
      { 
        error: "Failed to save settings", 
        details: error.message 
      }, 
      { status: 500 }
    );
  }
}
