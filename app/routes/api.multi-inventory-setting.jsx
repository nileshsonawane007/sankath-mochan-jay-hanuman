import { json } from "@remix-run/node";
import prisma from "../db.server.js";
import { authenticate } from "../shopify.server.js";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

export async function loader({ request }) {
  const url = new URL(request.url);
  const shopDomain = url.searchParams.get("shop");

  if (!shopDomain) {
    return json({ success: false, message: "Missing shop domain" }, { status: 400, headers: corsHeaders });
  }

  try {
    const record = await prisma.stockStatusSetting.findUnique({
      where: { shopDomain },
    });

    if (!record) {
      return json({ success: false, message: "No settings found" }, { status: 404, headers: corsHeaders });
    }

    const data =
      typeof record.locationSettings === "string"
        ? JSON.parse(record.locationSettings)
        : record.locationSettings;

    let fulfillmentSettings = record.fulfillment_settings;
    if (typeof fulfillmentSettings === "string") {
      try {
        fulfillmentSettings = JSON.parse(fulfillmentSettings);
      } catch {
        // fallback: leave as string if not JSON
      }
    }

    return json({ success: true, data, fulfillment_settings: fulfillmentSettings }, { headers: corsHeaders });
  } catch (error) {
    console.error("Error fetching public stock settings:", error);
    return json({ success: false, message: "Internal server error" }, { status: 500, headers: corsHeaders });
  }
}
