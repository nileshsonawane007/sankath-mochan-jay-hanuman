import {
  Page,
  Layout,
  Card,
  Text,
  Checkbox,
  TextField,
  InlineStack,
  BlockStack,
  Divider,
  Box,
  Badge,
  Icon,
  Button,
} from "@shopify/polaris";
import { PhoneIcon, LocationIcon, InfoIcon } from "@shopify/polaris-icons";
import { useEffect, useState } from "react";
import { useSubmit, Link } from "@remix-run/react";

export default function StockStatusSettings() {
  const submit = useSubmit();
  const [isDirty, setIsDirty] = useState(false);

  const [displayStock, setDisplayStock] = useState(true);
  const [showBgColor, setShowBgColor] = useState(true);
  const [showInventory, setShowInventory] = useState(true);
  const [showIndicator, setShowIndicator] = useState(true);
  const [inventoryLabel, setInventoryLabel] = useState("available");
  const [lowThreshold, setLowThreshold] = useState("5");

  const [colors, setColors] = useState({
    inStock: { text: "#166534", bg: "#dcfce7" },
    lowStock: { text: "#e05312", bg: "#fed7aa" },
    outStock: { text: "#4f4d4c", bg: "#e6e5e5" },
  });

  const [statusLabels, setStatusLabels] = useState({
    inStock: "In Stock",
    lowStock: "Low Stock",
    outStock: "Out of Stock",
  });

  const [locations, setLocations] = useState([]);
  const [locationDetails, setLocationDetails] = useState([]);

  // Location display settings
  const [showLocationAddress, setShowLocationAddress] = useState(true);
  const [showLocationIcon, setShowLocationIcon] = useState(true);
  const [showPhoneNumber, setShowPhoneNumber] = useState(true);
  const [showPhoneIcon, setShowPhoneIcon] = useState(true);

  // Additional Settings (Header & Footer)
  const [showHeader, setShowHeader] = useState(true);
  const [headerTitle, setHeaderTitle] = useState("Store Availability");
  const [headerCollapsible, setHeaderCollapsible] = useState(false);

  const [showFooter, setShowFooter] = useState(true);
  const [footerText, setFooterText] = useState("Usually ships within 1–2 business days");

  // Hide Soldout Location
  const [hideSoldOutLocations, setHideSoldOutLocations] = useState(false);
  // Hide Location Manually
  const [hiddenLocations, setHiddenLocations] = useState([]);

  useEffect(() => {
    async function fetchLocations() {
      try {
        const res = await fetch("/api/location-detail");
        const data = await res.json();
        const edges = data?.data?.locations?.edges || [];
        const mappedLocations = edges.map((edge) => ({
          name: edge.node.name,
          address: edge.node.address?.formatted || "",
          phone: edge.node.address?.phone || null,
        }));
        const mappedDetails = edges.map((edge) => ({
          name: edge.node.name,
          address: edge.node.address?.formatted || "",
          phone: edge.node.address?.phone || null,
          stock: Math.floor(Math.random() * 20), // mock random stock for preview
          status: "In Stock",
        }));
        setLocations(mappedLocations);
        setLocationDetails(mappedDetails);
      } catch (err) {
        setLocations([]);
        setLocationDetails([]);
      }
    }

    async function loadSavedSettings() {
      try {
        const response = await fetch('/api/load-stock-settings');
        if (response.ok) {
          const data = await response.json();
          if (data.success && data.locationSettings) {
            const settings = data.locationSettings;

            // Update all state variables with saved settings
            if (settings.displayStock !== undefined) setDisplayStock(settings.displayStock);
            if (settings.showBgColor !== undefined) setShowBgColor(settings.showBgColor);
            if (settings.showInventory !== undefined) setShowInventory(settings.showInventory);
            if (settings.showIndicator !== undefined) setShowIndicator(settings.showIndicator);
            if (settings.inventoryLabel !== undefined) setInventoryLabel(settings.inventoryLabel);
            if (settings.lowThreshold !== undefined) setLowThreshold(settings.lowThreshold);
            if (settings.colors !== undefined) setColors(settings.colors);
            if (settings.statusLabels !== undefined) setStatusLabels(settings.statusLabels);
            if (settings.showLocationAddress !== undefined) setShowLocationAddress(settings.showLocationAddress);
            if (settings.showLocationIcon !== undefined) setShowLocationIcon(settings.showLocationIcon);
            if (settings.showPhoneNumber !== undefined) setShowPhoneNumber(settings.showPhoneNumber);
            if (settings.showPhoneIcon !== undefined) setShowPhoneIcon(settings.showPhoneIcon);

            if (settings.showHeader !== undefined) setShowHeader(settings.showHeader);
            if (settings.headerTitle !== undefined) setHeaderTitle(settings.headerTitle);
            if (settings.headerCollapsible !== undefined) setHeaderCollapsible(settings.headerCollapsible);

            if (settings.showFooter !== undefined) setShowFooter(settings.showFooter);
            if (settings.footerText !== undefined) setFooterText(settings.footerText);
            // Hide Soldout Location
            if (settings.hideSoldOutLocations !== undefined) setHideSoldOutLocations(settings.hideSoldOutLocations);

            // Also update locations order if saved
            if (settings.locations && Array.isArray(settings.locations)) {
              setLocations(settings.locations);

              // Rebuild locationDetails to match the saved order and include addresses
              const rebuiltLocationDetails = settings.locations.map((savedLoc) => ({
                name: savedLoc.name,
                address: savedLoc.address || "",
                phone: savedLoc.phone || null,
                stock: Math.floor(Math.random() * 20), // mock random stock for preview
                status: "In Stock",
              }));
              setLocationDetails(rebuiltLocationDetails);
            }

            console.log('Settings loaded successfully!');
          } else if (data.success && !data.locationSettings) {
            console.log('No saved settings found, using defaults');
          }
        } else {
          const errorData = await response.json();
          console.error('Failed to load settings:', errorData.error);
        }
      } catch (error) {
        console.error('Error loading saved settings:', error);
      }
    }

    fetchLocations();
    loadSavedSettings();
  }, []);

  const handleDiscard = () => {
    setIsDirty(false);
  };

  const markDirty = () => {
    if (!isDirty) {
      setIsDirty(true);
    }
  };

  const handleDisplayStockChange = (value) => {
    setDisplayStock(value);
    markDirty();
  };

  const handleShowBgColorChange = (value) => {
    setShowBgColor(value);
    markDirty();
  };

  const handleShowInventoryChange = (value) => {
    setShowInventory(value);
    markDirty();
  };

  const handleShowIndicatorChange = (value) => {
    setShowIndicator(value);
    markDirty();
  };

  const handleInventoryLabelChange = (value) => {
    setInventoryLabel(value);
    markDirty();
  };

  const handleLowThresholdChange = (value) => {
    setLowThreshold(value);
    markDirty();
  };

  const handleColorsChange = (newColors) => {
    setColors(newColors);
    markDirty();
  };

  const handleStatusLabelsChange = (newStatusLabels) => {
    setStatusLabels(newStatusLabels);
    markDirty();
  };

  const handleLocationSettingsChange = (setting, value) => {
    switch (setting) {
      case 'showLocationAddress':
        setShowLocationAddress(value);
        break;
      case 'showLocationIcon':
        setShowLocationIcon(value);
        break;
      case 'showPhoneNumber':
        setShowPhoneNumber(value);
        break;
      case 'showPhoneIcon':
        setShowPhoneIcon(value);
        break;
    }
    markDirty();
  };

  // reorder locations and sync preview instantly
  const moveLocation = (index, direction) => {
    const newLocations = [...locations];
    const newLocationDetails = [...locationDetails];
    const targetIndex = direction === "up" ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= newLocations.length) return;

    [newLocations[index], newLocations[targetIndex]] = [
      newLocations[targetIndex],
      newLocations[index],
    ];
    [newLocationDetails[index], newLocationDetails[targetIndex]] = [
      newLocationDetails[targetIndex],
      newLocationDetails[index],
    ];

    setLocations(newLocations);
    setLocationDetails(newLocationDetails);
    markDirty(); // Mark form as dirty when locations are reordered
  };

  return (
    <Page
      title="Product Inventory Stock Status Settings"
      narrowWidth={false}
      primaryAction={{
        content: "Complete Widget Setup",
        onAction: () => {
          window.location.href = "/app?triggerWidget=true";
        }
      }}
    >
      <form
        data-save-bar
        data-dirty={isDirty}
        onSubmit={async (event) => {
          event.preventDefault();

          const settingsData = {
            displayStock,
            showBgColor,
            showInventory,
            showIndicator,
            inventoryLabel,
            lowThreshold,
            colors,
            statusLabels,
            locations,
            showLocationAddress,
            showLocationIcon,
            showPhoneNumber,
            showPhoneIcon,

            // new ones ↓
            showHeader,
            headerTitle,
            headerCollapsible,
            showFooter,
            footerText,
            // Hide Soldout Location
            hideSoldOutLocations,
            hiddenLocations,
          };

          console.log('Saving settings with locations:', locations);

          try {
            const response = await fetch('/api/save-stock-settings', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({ locationSettings: settingsData }),
            });

            const result = await response.json();

            if (response.ok && result.success) {
              console.log('Settings saved successfully!', result.message);
              setIsDirty(false);
            } else {
              console.error('Failed to save settings:', result.error || result.details);
            }
          } catch (error) {
            console.error('Error saving settings:', error);
          }
        }}
      >


        <Layout>
          {/* LEFT SETTINGS PANEL */}
          <Layout.Section>
            <div
              style={{
                maxHeight: '100vh',
                overflowY: 'scroll',
                paddingRight: 32, 
                marginRight: -24,
                paddingBottom: 32,
                boxSizing: 'content-box',
                scrollbarWidth: "none",        
                msOverflowStyle: "none",  
              }}
            >
              <BlockStack gap="600">
                {/* Stock Status Settings */}
                <Card>
                  <BlockStack gap="400">
                    <Text variant="headingMd">Product Inventory Stock Status Settings</Text>
                    <Text tone="subdued">
                      Set how stock status is shown
                    </Text>

                    <Checkbox
                      label="Display inventory status"
                      checked={displayStock}
                      onChange={handleDisplayStockChange}
                      helpText="Show availability as In, Low, or Out of Stock"
                      name="displayStock"
                    />

                    <Checkbox
                      label="Show status with background color"
                      checked={showBgColor}
                      onChange={handleShowBgColorChange}
                      helpText="Turn on background color highlighting for stock status"
                      name="showBgColor"
                    />

                    <Box paddingBlockStart="200">
                      <table
                        style={{
                          width: "100%",
                          borderCollapse: "collapse",
                          border: "1px solid #e1e3e5",
                          borderRadius: "8px",
                        }}
                      >
                        <thead>
                          <tr
                            style={{
                              background: "#f9fafb",
                              borderBottom: "1px solid #e1e3e5",
                            }}
                          >
                            <th style={{ textAlign: "left", padding: "10px 12px" }}>
                              Status
                            </th>
                            <th style={{ textAlign: "left", padding: "10px 12px" }}>
                              Display Text
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {[
                            { key: "inStock", label: "In Stock" },
                            { key: "lowStock", label: "Low Stock" },
                            { key: "outStock", label: "Out of Stock" },
                          ].map((item) => (
                            <tr
                              key={item.key}
                              style={{ borderBottom: "1px solid #f1f2f3" }}
                            >
                              <td style={{ padding: "10px 12px" }}>{item.label}</td>
                              <td style={{ padding: "10px 12px" }}>
                                <TextField
                                  value={statusLabels[item.key]}
                                  onChange={(value) =>
                                    handleStatusLabelsChange({
                                      ...statusLabels,
                                      [item.key]: value,
                                    })
                                  }
                                  autoComplete="off"
                                  name={`statusLabel_${item.key}`}
                                />
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </Box>
                  </BlockStack>
                </Card>

                {/* Inventory Count Settings */}
                <Card>
                  <BlockStack gap="400">
                    <Text variant="headingMd">Inventory Count Settings</Text>
                    <Text tone="subdued">
                      Configure how inventory quantities are displayed
                    </Text>

                    <Checkbox
                      label="Show inventory count"
                      checked={showInventory}
                      onChange={handleShowInventoryChange}
                      helpText="Display the exact number of units available"
                      name="showInventory"
                    />

                    <Checkbox
                      label="Show stock status indicator"
                      checked={showIndicator}
                      onChange={handleShowIndicatorChange}
                      helpText="Display a visual indicator next to the inventory count"
                      name="showIndicator"
                    />

                    <TextField
                      label="Inventory count label"
                      value={inventoryLabel}
                      onChange={handleInventoryLabelChange}
                      placeholder="available"
                      helpText='Optional text shown next to the quantity (e.g., "units")'
                      name="inventoryLabel"
                    />

                    <TextField
                      label="Low inventory threshold"
                      type="number"
                      value={lowThreshold}
                      onChange={handleLowThresholdChange}
                      helpText='Set the inventory count that triggers the "Low Stock" label'
                      name="lowThreshold"
                    />
                  </BlockStack>
                </Card>

                {/* Status Colors */}
                <Card>
                  <BlockStack gap="400">
                    <Text variant="headingMd">Status Colors</Text>
                    <Text tone="subdued">
                      Select colors to represent each stock status
                    </Text>

                    <Box>
                      <table
                        style={{
                          width: "100%",
                          borderCollapse: "collapse",
                          border: "1px solid #e1e3e5",
                          borderRadius: "8px",
                        }}
                      >
                        <thead>
                          <tr
                            style={{
                              background: "#f9fafb",
                              borderBottom: "1px solid #e1e3e5",
                            }}
                          >
                            <th style={{ textAlign: "left", padding: "10px 12px" }}>
                              Status
                            </th>
                            <th style={{ textAlign: "left", padding: "10px 12px" }}>
                              Text Color
                            </th>
                            <th style={{ textAlign: "left", padding: "10px 12px" }}>
                              Background Color
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {["inStock", "lowStock", "outStock"].map((key) => {
                            const label =
                              key === "inStock"
                                ? "In Stock"
                                : key === "lowStock"
                                  ? "Low Stock"
                                  : "Out of Stock";
                            // Provide fallback if colors[key] is undefined
                            const colorObj = colors[key] || { text: "#000000", bg: "#ffffff" };
                            return (
                              <tr key={key} style={{ borderBottom: "1px solid #f1f2f3" }}>
                                <td style={{ padding: "10px 12px" }}>{label}</td>
                                <td style={{ padding: "10px 12px" }}>
                                  <InlineStack gap="200" align="center">
                                    <input
                                      type="color"
                                      value={colorObj.text}
                                      onChange={(e) =>
                                        handleColorsChange({
                                          ...colors,
                                          [key]: {
                                            ...colorObj,
                                            text: e.target.value,
                                          },
                                        })
                                      }
                                      name={`color_text_${key}`}
                                      style={{
                                        width: "40px",
                                        height: "32px",
                                        borderRadius: "6px",
                                        border: "1px solid #d0d3d6",
                                        background: "#fff",
                                        cursor: "pointer",
                                      }}
                                    />
                                    <Text variant="bodySm" color="subdued">
                                      {colorObj.text}
                                    </Text>
                                  </InlineStack>
                                </td>
                                <td style={{ padding: "10px 12px" }}>
                                  <InlineStack gap="200" align="center">
                                    <input
                                      type="color"
                                      value={colorObj.bg}
                                      onChange={(e) =>
                                        handleColorsChange({
                                          ...colors,
                                          [key]: {
                                            ...colorObj,
                                            bg: e.target.value,
                                          },
                                        })
                                      }
                                      name={`color_bg_${key}`}
                                      style={{
                                        width: "40px",
                                        height: "32px",
                                        borderRadius: "6px",
                                        border: "1px solid #d0d3d6",
                                        background: "#fff",
                                        cursor: "pointer",
                                      }}
                                    />
                                    <Text variant="bodySm" color="subdued">
                                      {colorObj.bg}
                                    </Text>
                                  </InlineStack>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </Box>

                    <Divider />
                    <Button
                      variant="plain"
                      size="slim"
                      textAlign="end"
                      onClick={() => {
                        handleColorsChange({
                          inStock: { text: "#166534", bg: "#dcfce7" },
                          lowStock: { text: "#e05312", bg: "#fed7aa" },
                          outStock: { text: "#4f4d4c", bg: "#e6e5e5" },
                        });
                      }}
                    >
                      Reset to Default
                    </Button>
                  </BlockStack>
                </Card>

                {/* Location Settings */}
                <Card>
                  <BlockStack gap="400">
                    <Text variant="headingMd">Location Settings</Text>
                    <Text tone="subdued">
                      Choose which locations are shown and how they appear to
                      customers
                    </Text>

                    <Box
                      padding="300"
                      style={{
                        border: "1px solid #e1e3e5",
                        borderRadius: "8px",
                        marginTop: "10px",
                      }}
                    >
                      <table
                        style={{
                          width: "100%",
                          borderCollapse: "collapse",
                        }}
                      >
                        <thead>
                          <tr
                            style={{
                              background: "#f9fafb",
                              borderBottom: "1px solid #e1e3e5",
                            }}
                          >
                            <th style={{ textAlign: "left", padding: "10px 12px" }}>
                              Location Name
                            </th>
                            <th style={{ textAlign: "left", padding: "10px 12px" }}>
                              Order
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {locations.map((loc, index) => (
                            <tr
                              key={loc.name}
                              style={{
                                borderBottom:
                                  index !== locations.length - 1
                                    ? "1px solid #f1f2f3"
                                    : "none",
                            }}
                          >
                            <td style={{ padding: "12px 12px" }}>
                              <InlineStack gap="200" align="center">
                                <Checkbox checked onChange={() => { }} />
                                <TextField value={loc.name} onChange={() => { }} />
                              </InlineStack>
                            </td>
                            <td style={{ padding: "12px 12px" }}>
                              <InlineStack gap="100">
                                <button
                                  onClick={() => moveLocation(index, "up")}
                                  style={{
                                    background: "transparent",
                                    border: "1px solid #dcdcdc",
                                    borderRadius: "6px",
                                    width: "28px",
                                    height: "28px",
                                    cursor: "pointer",
                                  }}
                                >
                                  ↑
                                </button>
                                <button
                                  onClick={() => moveLocation(index, "down")}
                                  style={{
                                    background: "transparent",
                                    border: "1px solid #dcdcdc",
                                    borderRadius: "6px",
                                    width: "28px",
                                    height: "28px",
                                    cursor: "pointer",
                                  }}
                                >
                                  ↓
                                </button>
                              </InlineStack>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </Box>

                  <Box paddingBlockStart="300">
                    <Checkbox
                      label="Show location address"
                      checked={showLocationAddress}
                      onChange={(value) => handleLocationSettingsChange('showLocationAddress', value)}
                      helpText="Display each location's address"
                      name="showLocationAddress"
                    />
                    <Checkbox
                      label="Show location icon"
                      checked={showLocationIcon}
                      onChange={(value) => handleLocationSettingsChange('showLocationIcon', value)}
                      helpText="Display a pin icon next to the address"
                      name="showLocationIcon"
                    />
                    <Checkbox
                      label="Show phone number"
                      checked={showPhoneNumber}
                      onChange={(value) => handleLocationSettingsChange('showPhoneNumber', value)}
                      helpText="Display each location's phone number"
                      name="showPhoneNumber"
                    />
                    <Checkbox
                      label="Show phone icon"
                      checked={showPhoneIcon}
                      onChange={(value) => handleLocationSettingsChange('showPhoneIcon', value)}
                      helpText="Display a phone icon next to the number"
                      name="showPhoneIcon"
                    />
                  </Box>
                </BlockStack>
              </Card>
                 <Card>
                  <BlockStack gap="400">
                    <Text variant="headingMd">Hide Locations</Text>
                    <Text tone="subdued">
                      Choose locations to hide from the store availability section
                    </Text>
                        {/* Hide Soldout Location Section */}
                  <Checkbox
                    label="Hide Soldout Locations"
                    checked={hideSoldOutLocations}
                    onChange={(value) => {
                      setHideSoldOutLocations(value);
                      markDirty();
                    }}
                    helpText="Hide locations where stock is 0 from the list and preview"
                    name="hideSoldOutLocations"
                  />
                  {/* Hide Location Manually Section */}
                  <Box paddingBlockStart="200">
                    <Text variant="bodyMd" fontWeight="semibold">Hide Locations Manually</Text>
                    <BlockStack gap="100">
                      {locations.map((loc, idx) => (
                        <Checkbox
                          key={loc.name}
                          label={loc.name}
                          checked={hiddenLocations.includes(loc.name)}
                          onChange={(checked) => {
                            setHiddenLocations((prev) =>
                              checked
                                ? [...prev, loc.name]
                                : prev.filter((name) => name !== loc.name)
                            );
                            markDirty();
                          }}
                          name={`hideLocation_${loc.name}`}
                        />
                      ))}
                    </BlockStack>
                    <Text tone="subdued" variant="bodySm">Manually hide specific locations from the list and preview</Text>
                  </Box>
                    </BlockStack>
                 </Card>
              {/* Header & Footer Settings */}
              <Card>
                <BlockStack gap="400">
                  <Text variant="headingMd">Header & Footer Settings</Text>
                  <Text tone="subdued">
                    Customize the header and footer display
                  </Text>
                  <Checkbox
                    label="Show header"
                    checked={showHeader}
                    onChange={(value) => {
                      setShowHeader(value);
                      markDirty();
                    }}
                    helpText="Display a header above the store availability section"
                    name="showHeader"
                  />

                  {showHeader && (
                    <TextField
                      label="Header title"
                      value={headerTitle}
                      onChange={(value) => {
                        setHeaderTitle(value);
                        markDirty();
                      }}
                      placeholder="Store Availability"
                      helpText="The title shown in the header"
                      name="headerTitle"
                    />
                  )}

                  <Checkbox
                    label="Header collapsible"
                    checked={headerCollapsible}
                    onChange={(value) => {
                      setHeaderCollapsible(value);
                      markDirty();
                    }}
                    helpText="Allow users to collapse/expand the section"
                    name="headerCollapsible"
                  />

                  <Checkbox
                    label="Show footer"
                    checked={showFooter}
                    onChange={(value) => {
                      setShowFooter(value);
                      markDirty();
                    }}
                    helpText="Display a footer below the store availability section"
                    name="showFooter"
                  />

                  {showFooter && (
                    <TextField
                      label="Footer text"
                      value={footerText}
                      onChange={(value) => {
                        setFooterText(value);
                        markDirty();
                      }}
                      placeholder="Usually ships within 1–2 business days"
                      helpText="The text shown in the footer"
                      name="footerText"
                    />
                  )}
                </BlockStack>
              </Card>
            </BlockStack>
            </div>
          </Layout.Section>

          {/* RIGHT PREVIEW PANEL */}

          <Layout.Section variant="oneThird">
            <Card style={{ position: "sticky", top: 24 }}>
              <BlockStack gap="400">
                <Text variant="headingMd">Preview</Text>

                <InlineStack align="start" gap="200">
                  <Text>See how inventory details appear on product pages</Text>
                </InlineStack>

                <Box
                  background="bg-surface-secondary"
                  borderRadius="large"
                  padding="400"
                  style={{ marginTop: "8px" }}
                >


                  {/* Store Availability Card */}
                  <Card sectioned>
                    <BlockStack gap="300">
                      {showHeader && (
                        <Text variant="headingMd">{headerTitle}</Text>
                      )}

                      {locationDetails
                        .filter(loc => 
                          (!hideSoldOutLocations || loc.stock > 0) &&
                          !hiddenLocations.includes(loc.name)
                        )
                        .map((loc, i) => {
                        let status = statusLabels.outStock;
                        if (loc.stock > 0 && loc.stock <= Number(lowThreshold)) {
                          status = statusLabels.lowStock;
                        } else if (loc.stock > Number(lowThreshold)) {
                          status = statusLabels.inStock;
                        }

                        const colorKey =
                          status === statusLabels.inStock
                            ? "inStock"
                            : status === statusLabels.lowStock
                              ? "lowStock"
                              : "outStock";

                        return (
                          <Box
                            key={i}
                            paddingBlock="200"
                            style={{
                              borderBottom:
                                i !== locationDetails.length - 1
                                  ? "1px solid #f0f0f0"
                                  : "none",
                              paddingBottom: "12px",
                            }}
                          >
                            {/* Location Name + Status */}
                            <InlineStack
                              gap="200"
                              align="space-between"
                              blockAlign="center"
                              fullWidth
                            >
                              <Text fontWeight="semibold">{loc.name}</Text>
                              {displayStock && (
                                <span
                                  style={{
                                    backgroundColor: showBgColor ? colors[colorKey]?.bg ?? "transparent" : "transparent",
                                    border: showBgColor ? "none" : `1px solid ${colors[colorKey].text}`,
                                    borderRadius: "4px",
                                    padding: "4px 8px",
                                    fontSize: "12px",
                                    fontWeight: "500",
                                    whiteSpace: "nowrap",
                                    lineHeight: "1.2",
                                  }}
                                >
                                  {status}
                                </span>
                              )}
                            </InlineStack>
                            {/* Address */}
                            {showLocationAddress && loc.address && (
                              <div style={{ display: "flex", alignItems: "center", marginTop: "4px" }}>
                                {showLocationIcon && (
                                  <Icon source={LocationIcon} tone="subdued" />
                                )}

                                <Text
                                  tone="subdued"
                                  variant="bodySm"
                                  as="span"
                                  style={{ marginLeft: "6px", display: "inline" }}
                                >
                                  {loc.address}
                                </Text>
                              </div>
                            )}

                            {/* Phone */}
                            {showPhoneNumber && loc.phone && (
                              <div
                                style={{
                                  display: "flex",
                                  alignItems: "center",
                                  justifyContent: "flex-start", // ensure it doesn't push to edges
                                  gap: "6px",                    // space between icon and text
                                  marginTop: "4px",
                                  flex: "0 0 auto"               // do not grow or shrink in a flex parent
                                }}
                              >
                                {showPhoneIcon && (
                                  <span style={{ display: "inline-flex", lineHeight: 0 }}>
                                    <Icon source={PhoneIcon} tone="subdued" />
                                  </span>
                                )}

                                <Text tone="subdued" variant="bodySm" as="span" style={{ display: "inline" }}>
                                  {loc.phone}
                                </Text>
                              </div>
                            )}


                            {/* Stock */}
                            {showInventory && (
                              <InlineStack gap="150" align="start" style={{ marginTop: "4px" }}>
                                {showIndicator && (
                                  <span
                                    style={{
                                      display: "inline-block",
                                      width: "10px",
                                      height: "10px",
                                      borderRadius: "50%",
                                      backgroundColor: colors[colorKey]?.text ?? "#000",

                                    }}
                                  ></span>
                                )}
                                <Text tone="subdued" variant="bodySm">
                                  {`${loc.stock} ${inventoryLabel}`}
                                </Text>
                              </InlineStack>
                            )}
                          </Box>
                        );
                      })}
                    </BlockStack>
                  </Card>

                  {/* Shipping Info */}
                  {showFooter && (
                    <Box
                      paddingBlockStart="400"
                      paddingInline="200"
                      style={{
                        border: "1px solid #e5e7eb",
                        background: "#fafafa",
                        borderRadius: "8px",
                        marginTop: "20px",
                      }}
                    >
                      <InlineStack gap="200" align="start">
                        <Icon source={InfoIcon} tone="subdued" />
                        <Text tone="subdued" variant="bodySm">
                          {footerText}
                        </Text>
                      </InlineStack>
                    </Box>
                  )}

                  {/* Add to Theme Editor Button */}
                  <Box paddingBlockStart="400" paddingInline="200">
                    <Button fullWidth>Add extension to Theme Editor</Button>
                  </Box>
                </Box>
              </BlockStack>
            </Card>
          </Layout.Section>

        </Layout>
      </form>
    </Page>
  );
}
