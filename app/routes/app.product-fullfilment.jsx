import { useState, useCallback, useEffect, useRef } from "react";
import {
  Page,
  Card,
  Text,
  RadioButton,
  InlineStack,
  BlockStack,
  Select,
  Banner,
  Checkbox,
  Link,
  Divider,
  Button,
  Icon,
} from "@shopify/polaris";

import { DeleteIcon, DragHandleIcon } from "@shopify/polaris-icons";
//  import prisma from "../db.server.js";
//  import { authenticate } from "../shopify.server.js";
//  import { json } from "@remix-run/node";


// //  Fulfillment Rules Component
//  export const action = async ({ request }) => {
//    const actionStartTime = performance.now();
//  console.log("FulfillmentRules: Action started");
//    const { session } = await authenticate.admin(request);
//    const shop = session.shop;
//    const accessToken = session.accessToken;
//    const apiversion = process.env.SHOPIFY_API_VERSION;
//    const body = await request.json();
//    const fulfillment_settings = body.fulfillment_settings;
//    // Map frontend keys to DB keys if needed
//    const optionMap = {
//      enabled: "enabledFullfillment",
//      product_selection: "requiredSelectLocation",
//      single_location: "purchaseFromOneLocation",
//      priority_list: "locationPriorityList"
//      // Add more mappings as needed
//    };
//    // Save each setting to DB
//    for (const [key, value] of Object.entries(fulfillment_settings)) {
//      const dbKey = optionMap[key] || key;
//      let optionValue = value;
//      // Convert booleans to string for DB
//      if (optionValue === true) optionValue = "true";
//      if (optionValue === false) optionValue = "false";
//      if (Array.isArray(optionValue)) optionValue = JSON.stringify(optionValue);
//      const existingSetting = await prisma.multilocation_settings.findFirst({
//        where: { shop, option_key: dbKey },
//      });
//      if (existingSetting) {
//        await prisma.multilocation_settings.update({
//          where: { id: existingSetting.id },
//          data: { option_value: optionValue },
//        });
//      } else {
//        await prisma.multilocation_settings.create({
//          data: { shop, option_key: dbKey, option_value: optionValue },
//        });
//      }
//    }
//    // Shopify fulfillment constraint rule logic
//    if ("enabled" in fulfillment_settings) {
//      const enabled = fulfillment_settings.enabled === true || fulfillment_settings.enabled === "true";
//      const shopifyFunctionQuery = `
//        query {
//          shopifyFunctions(first: 25) {
//            nodes {
//              app { id title apiKey }
//              apiType
//              title
//              id
//            }
//          }
//        }`;
//      const shopifyFunctionResponse = await fetch(`https://${shop}/admin/api/${apiversion}/graphql.json`, {
//        method: "POST",
//        headers: {
//          "Content-Type": "application/json",
//          "X-Shopify-Access-Token": accessToken,
//        },
//        body: JSON.stringify({ query: shopifyFunctionQuery }),
//      });
//      const shopifyFunctionData = await shopifyFunctionResponse.json();
//      if (enabled) {
//        // Create fulfillment constraint rule
//        const fn = shopifyFunctionData.data.shopifyFunctions.nodes.find(
//          (f) => f.apiType === "fulfillment_constraints" && f.title === "Multi-Inventory-Stock"
//        );
//        if (fn) {
//          const fulfillmentConstraintRuleCreateQuery = `
//            mutation fulfillmentConstraintRuleCreate($deliveryMethodTypes: [DeliveryMethodType!]!, $functionId: String!, $metafields: [MetafieldInput!]) {
//              fulfillmentConstraintRuleCreate(deliveryMethodTypes: $deliveryMethodTypes, functionId: $functionId, metafields: $metafields) {
//                fulfillmentConstraintRule { id }
//                userErrors { field message }
//              }
//            }`;
//          await fetch(`https://${shop}/admin/api/${apiversion}/graphql.json`, {
//            method: "POST",
//            headers: {
//              "Content-Type": "application/json",
//              "X-Shopify-Access-Token": accessToken,
//            },
//            body: JSON.stringify({
//              query: fulfillmentConstraintRuleCreateQuery,
//              variables: {
//                deliveryMethodTypes: ["PICK_UP", "LOCAL", "SHIPPING"],
//                functionId: fn.id,
//                metafields: [],
//              },
//            }),
//          });
//        }
//      } else {
//        // Delete fulfillment constraint rule
//        const getFulfillmentConstraintIdQuery = `
//          query {
//            fulfillmentConstraintRules {
//              id
//              function { id title apiType }
//            }
//          }`;
//        const getFulfillmentConstraintIdResponse = await fetch(`https://${shop}/admin/api/${apiversion}/graphql.json`, {
//          method: "POST",
//          headers: {
//            "Content-Type": "application/json",
//            "X-Shopify-Access-Token": accessToken,
//          },
//          body: JSON.stringify({ query: getFulfillmentConstraintIdQuery }),
//        });
//        console.log("FulfillmentRules: Fetched fulfillment constraint rules for deletion");
//        const getFulfillmentConstraintIdData = await getFulfillmentConstraintIdResponse.json();
//        for (const rule of getFulfillmentConstraintIdData.data.fulfillmentConstraintRules) {
//          if (rule.function.apiType === "fulfillment_constraints" && rule.function.title === "Multi-Inventory-Stock") {
//            const deleteFulfillmentConstraintRuleQuery = `
//              mutation fulfillmentConstraintRuleDelete($id: ID!) {
//                fulfillmentConstraintRuleDelete(id: $id) {
//                  userErrors { field message }
//                }
//              }`;
//            await fetch(`https://${shop}/admin/api/${apiversion}/graphql.json`, {
//              method: "POST",
//              headers: {
//                "Content-Type": "application/json",
//                "X-Shopify-Access-Token": accessToken,
//              },
//              body: JSON.stringify({
//                query: deleteFulfillmentConstraintRuleQuery,
//                variables: { id: rule.id },
//              }),
//            });
//          }
//        }
//      }
//    }
//    logger.info(`FulfillmentRules: Action time: ${(performance.now() - actionStartTime).toFixed(2)}ms`);
//    return json({ success: true });
//  };



export default function FulfillmentRules() {
  const [isFulfillmentEnabled, setIsFulfillmentEnabled] = useState(true); // NEW
  const [rule, setRule] = useState("product_selection");
  const [requireLocation, setRequireLocation] = useState(false);
  const [priorityLocation, setPriorityLocation] = useState("");
  const [singleLocation, setSingleLocation] = useState("");
  const [locations, setLocations] = useState([]);
  const [priorityList, setPriorityList] = useState([]);
  const [isDirty, setIsDirty] = useState(false);

  const dragItem = useRef();
  const dragOverItem = useRef();

  const toggleFulfillment = () => {
    setIsFulfillmentEnabled((prev) => !prev);
    setIsDirty(true);
  };

  const handleRuleChange = useCallback((value) => {
    setRule(value);
    setIsDirty(true);
  }, []);

  const toggleRequire = useCallback(() => {
    setRequireLocation((prev) => !prev);
    setIsDirty(true);
  }, []);

  useEffect(() => {
    async function fetchLocations() {
      try {
        const res = await fetch("/api/location-detail");
        const data = await res.json();
        const locs =
          data?.data?.locations?.edges?.map((edge) => ({
            label: edge.node.name,
            value: edge.node.id,
          })) || [];
        setLocations(locs);
      } catch (e) {
        setLocations([]);
      }
    }
    fetchLocations();
  }, []);

  const handlePriorityLocationChange = (value) => {
    setPriorityLocation(value);
    setIsDirty(true);
    if (value && !priorityList.includes(value)) {
      setPriorityList((prev) => [...prev, value]);
    }
  };

  const removeLocationFromPriority = useCallback((locationToRemove) => {
    setPriorityList((prev) => prev.filter((location) => location !== locationToRemove));
    setIsDirty(true);
  }, []);

  const handleDragStart = (index) => {
    dragItem.current = index;
  };

  const handleDragEnter = (index) => {
    dragOverItem.current = index;
  };

  const handleDragEnd = () => {
    const listCopy = [...priorityList];
    const draggedItem = listCopy[dragItem.current];
    listCopy.splice(dragItem.current, 1);
    listCopy.splice(dragOverItem.current, 0, draggedItem);
    setPriorityList(listCopy);
    dragItem.current = null;
    dragOverItem.current = null;
  };

  const handleSingleLocationChange = (value) => {
    setSingleLocation(value);
    setIsDirty(true);
  };

  return (
    <Page title="Fulfillment Rules">

      <form
        data-save-bar
        data-dirty={isDirty}
        onSubmit={async (event) => {
          event.preventDefault();

          let fulfillment_settings = {
            enabled: isFulfillmentEnabled,
            product_selection: rule === "product_selection",
            single_location: rule === "single_location",
            priority_list: rule === "priority",
          };

          if (rule === "product_selection") {
            fulfillment_settings.require_location = requireLocation;
          }

          if (rule === "single_location") {
            fulfillment_settings.single_location = singleLocation;
          }

          if (rule === "priority") {
            fulfillment_settings.priority_list = priorityList;
          }

          // === SAVE TO BACKEND === //
          const res = await fetch("/api/save-stock-settings", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ fulfillment_settings }),
          });

          if (res.ok) {
            setIsDirty(false); // Reset Save Bar
          }
        }}
      >

        <div style={{ display: "flex", gap: 32 }}>
          <div style={{ width: "35%" }}>
            <BlockStack gap="200">
              <Text as="h2" variant="headingMd">
                Fulfillment rule
              </Text>
              <Text tone="subdued" variant="bodySm">
                Choose rule to set the location order will be allocated to
              </Text>
            </BlockStack>
          </div>

          <div style={{ width: "65%" }}>
            <BlockStack flex={1}>
              <Card padding="500">
                <BlockStack gap="400">

                  {/* --------------------- FULFILLMENT ON/OFF TOGGLE --------------------- */}
                  <InlineStack align="end">
                    <Checkbox
                      label={isFulfillmentEnabled ? "Fulfillment: ON" : "Fulfillment: OFF"}
                      checked={isFulfillmentEnabled}
                      onChange={toggleFulfillment}
                    />
                  </InlineStack>
                  {/* ---------------------------------------------------------------------- */}

                  {!isFulfillmentEnabled && (
                    <Banner tone="critical">
                      Fulfillment rules are currently disabled.
                    </Banner>
                  )}

                  <Divider />

                  {/* Disable entire section when OFF */}
                  <div style={{ opacity: isFulfillmentEnabled ? 1 : 0.4, pointerEvents: isFulfillmentEnabled ? "auto" : "none" }}>

                    <BlockStack gap="300">
                      <RadioButton
                        label="Enable location selection on product pages"
                        checked={rule === "product_selection"}
                        id="product_selection"
                        name="rule"
                        onChange={() => handleRuleChange("product_selection")}
                      />

                      <RadioButton
                        label="Fulfill based on location priority"
                        checked={rule === "priority"}
                        id="priority"
                        name="rule"
                        onChange={() => handleRuleChange("priority")}
                      />

                      <RadioButton
                        label="Fulfill delivery orders from one selected location"
                        checked={rule === "single_location"}
                        id="single_location"
                        name="rule"
                        onChange={() => handleRuleChange("single_location")}
                      />
                    </BlockStack>

                    <Divider />

                    {rule === "product_selection" && (
                      <InlineStack align="space-between">
                        <Checkbox
                          label="Require location to be selected"
                          checked={requireLocation}
                          onChange={toggleRequire}
                        />

                        <Link monochrome removeUnderline>
                          <span style={{ color: "#B00020" }}>Disable rule</span>
                        </Link>
                      </InlineStack>
                    )}

                    {rule === "priority" && (
                      <BlockStack gap="400">
                        <Banner
                          tone="info"
                          title="Use this option to allocate orders as per location priority."
                        >
                          The app will move fulfillments only if stock is available at preferred location.
                        </Banner>

                        <Select
                          label="Select a location"
                          options={locations}
                          value={priorityLocation}
                          onChange={handlePriorityLocationChange}
                        />

                        {priorityList.length > 0 && (
                          <ul style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                            {priorityList.map((location, index) => (
                              <li
                                key={index}
                                style={{
                                  display: "flex",
                                  justifyContent: "space-between",
                                  alignItems: "center",
                                  cursor: "grab",
                                  boxShadow: "0 2px 8px rgba(0,0,0,0.08)",
                                  borderRadius: 6,
                                  background: "#fff",
                                  padding: "8px 5px"
                                }}
                                draggable
                                onDragStart={() => handleDragStart(index)}
                                onDragEnter={() => handleDragEnter(index)}
                                onDragEnd={handleDragEnd}
                                onDragOver={(e) => e.preventDefault()}
                              >
                                <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
                                  <Icon source={DragHandleIcon} tone="base" />
                                  {locations.find((loc) => loc.value === location)?.label}
                                </span>
                                <span
                                  style={{ cursor: "pointer" }}
                                  onClick={() => removeLocationFromPriority(location)}
                                >
                                  <Icon source={DeleteIcon} tone="critical" />
                                </span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </BlockStack>
                    )}

                    {rule === "single_location" && (
                      <Select
                        label="Select location"
                        options={locations}
                        value={singleLocation}
                        onChange={handleSingleLocationChange}
                      />
                    )}
                  </div>
                </BlockStack>
              </Card>
            </BlockStack>
          </div>
        </div>
      </form>
    </Page>
  );
}
