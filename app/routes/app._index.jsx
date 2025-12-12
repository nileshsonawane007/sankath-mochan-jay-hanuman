import { useEffect, useState } from "react";
import { useLoaderData, useSearchParams } from "@remix-run/react";
import {
  Page,
  Card,
  Text,
  RadioButton,
  Banner,
  BlockStack,
  InlineStack,
  Button,
  Spinner,
  Link,
  Divider,
  Icon,
  Collapsible,
  ProgressBar,
  Badge,
} from "@shopify/polaris";
import prisma from "../db.server.js";
import { authenticate } from "../shopify.server.js";
import {
  CheckCircleIcon,
  AlertTriangleIcon,
} from "@shopify/polaris-icons";

/* -------------------- DATABASE HELPERS -------------------- */
async function getSetupProgress(shopDomain) {
  return await prisma.setupProgress.findUnique({ where: { shopDomain } });
}

async function getAppEmbedStatuses(shopDomain) {
  return await prisma.appEmbedStatus.findMany({
    where: { shopDomain },
    orderBy: { updatedAt: "desc" },
  });
}

/* -------------------- LOADER -------------------- */
export async function loader({ request }) {
  const { session } = await authenticate.admin(request);
  const shopDomain = session.shop;

  const setupProgress = await getSetupProgress(shopDomain);
  const appEmbedStatuses = await getAppEmbedStatuses(shopDomain);

  return {
    shopDomain,
    themeEditorUrl: `https://${shopDomain}/admin/themes/current/editor?context=apps&template=product&activateAppId=019a6ca9-490b-7b73-9d76-1da0a4ed55fa/multi-inventory`,
    setupProgress,
    appEmbedStatuses: appEmbedStatuses.map((s) => ({
      themeId: s.themeId,
      themeName: s.themeName,
      isAppEmbedActive: s.isActive,
    })),
  };
}

/* -------------------- COMPONENT -------------------- */
export default function ThemeSelection() {
  const { shopDomain, setupProgress, appEmbedStatuses } = useLoaderData();
  const [searchParams, setSearchParams] = useSearchParams();
  const [themes, setThemes] = useState([]);
  const [currentAppEmbedStatuses, setCurrentAppEmbedStatuses] = useState(appEmbedStatuses || []);
  const [loading, setLoading] = useState(true);
  const [selectedTheme, setSelectedTheme] = useState(setupProgress?.selectedThemeId || null);
  const [openIndex, setOpenIndex] = useState(0);
  const [stepCompleted, setStepCompleted] = useState({
    theme: setupProgress?.themeCompleted || false,
    appEmbed: setupProgress?.appEmbedCompleted || false,
    appBlock: setupProgress?.appBlockCompleted || false,
    widget: setupProgress?.widgetCompleted || false,
  });

  /* -------------------- AUTO TRIGGER WIDGET SETUP -------------------- */
  useEffect(() => {
    const triggerWidget = searchParams.get("triggerWidget");
    console.log("Trigger widget check:", triggerWidget, "App block completed:", stepCompleted.appBlock, "Widget completed:", stepCompleted.widget);
    
    if (triggerWidget === "true" && stepCompleted.appBlock && !stepCompleted.widget) {
      console.log("Auto-triggering widget setup...");
      
      // Auto-trigger widget setup
      setStepCompleted((p) => ({ ...p, widget: true }));
      
      // Update progress in database
      const updateProgressAsync = async () => {
        try {
          const formData = new FormData();
          formData.append("action", "updateProgress");
          formData.append("stepType", "widget");
          formData.append("isCompleted", "true");
          await fetch("/api/app-embed-status", { method: "POST", body: formData });
          console.log("Widget progress updated successfully");
        } catch (err) {
          console.error("Failed to update widget progress:", err);
        }
      };
      
      updateProgressAsync();
      
      // Remove the parameter from URL and redirect
      setSearchParams((params) => {
        params.delete("triggerWidget");
        return params;
      });
      
      // Navigate to inventory settings page after setting up widget
      setTimeout(() => {
        console.log("Redirecting to inventory settings...");
        window.location.href = "/app/inventory-setting";
      }, 2000);
    }
  }, [searchParams, stepCompleted.appBlock, stepCompleted.widget, setSearchParams]);

  /* -------------------- DATA FETCH -------------------- */
  useEffect(() => {
    (async () => {
      try {
        const [themesRes, embedRes] = await Promise.all([
          fetch("/api/theme-check"),
          fetch("/api/app-embed-status"),
        ]);
        const [themesData, embedData] = await Promise.all([
          themesRes.json(),
          embedRes.json(),
        ]);

        if (themesData.success) setThemes(themesData.themes);
        if (embedData.success) {
          setCurrentAppEmbedStatuses(embedData.appEmbedStatuses);

          if (selectedTheme) {
            const currentStatus = embedData.appEmbedStatuses.find(
              (s) =>
                s.themeId.toString() === selectedTheme.toString()
            );
            if (currentStatus?.isAppEmbedActive && !setupProgress?.appEmbedCompleted) {
              setStepCompleted((p) => ({ ...p, appEmbed: true }));
            }
          } else {
            const hasActive = embedData.appEmbedStatuses.some((s) => s.isAppEmbedActive);
            if (hasActive && !setupProgress?.appEmbedCompleted) {
              setStepCompleted((p) => ({ ...p, appEmbed: true }));
            }
          }
        }
      } catch (err) {
        console.error("Failed to fetch data:", err);
      } finally {
        setLoading(false);
      }
    })();
  }, [setupProgress?.appEmbedCompleted, selectedTheme]);

  /* -------------------- HELPERS -------------------- */
  const totalSteps = 4;
  const completedCount = Object.values(stepCompleted).filter(Boolean).length;

  const toggleAccordion = (index) =>
    setOpenIndex(openIndex === index ? null : index);

  const getAppEmbedStatus = (themeId) =>
    currentAppEmbedStatuses.find(
      (s) => s.themeId.toString() === themeId?.toString()
    );

  const updateProgress = async (stepType, isCompleted, themeId = null) => {
    try {
      const formData = new FormData();
      formData.append("action", "updateProgress");
      formData.append("stepType", stepType);
      formData.append("isCompleted", isCompleted.toString());
      if (themeId) formData.append("themeId", themeId);
      await fetch("/api/app-embed-status", { method: "POST", body: formData });
    } catch (err) {
      console.error("Failed to update progress:", err);
    }
  };

  const refreshAppEmbedStatus = async () => {
    try {
      const url = selectedTheme
        ? `/api/app-embed-status?themeId=${selectedTheme}`
        : "/api/app-embed-status";
      const res = await fetch(url);
      const data = await res.json();

      if (data.success) {
        setCurrentAppEmbedStatuses(data.appEmbedStatuses);
        const current = data.appEmbedStatuses.find(
          (s) => s.themeId.toString() === selectedTheme?.toString()
        );
        if (current?.isAppEmbedActive) {
          setStepCompleted((p) => ({ ...p, appEmbed: true }));
          updateProgress("appEmbed", true);
        }
      } else if (data.themeId) {
        setCurrentAppEmbedStatuses((prev) => {
          const updated = prev.filter((s) => s.themeId !== data.themeId);
          updated.push({
            themeId: data.themeId,
            themeName: `Theme ${data.themeId}`,
            isAppEmbedActive: data.isAppEmbedActive,
          });
          return updated;
        });
        setStepCompleted((p) => ({
          ...p,
          appEmbed: data.isAppEmbedActive,
        }));
        updateProgress("appEmbed", data.isAppEmbedActive);
      }
    } catch (err) {
      console.error("Failed to refresh app embed status:", err);
    }
  };

  const checkAppBlockStatus = async () => {
    if (!selectedTheme) return false;
    
    try {
      const response = await fetch('/api/check-app-block', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ themeId: selectedTheme })
      });
      
      const data = await response.json();
      console.log("App block check response:", data);
      if (data.success) {
        const hasAppBlock = data.hasAppBlock;
        setStepCompleted((p) => ({ ...p, appBlock: hasAppBlock }));
        updateProgress("appBlock", hasAppBlock);
        return hasAppBlock;
      }
    } catch (err) {
      console.error("Failed to check app block status:", err);
    }
    return false;
  };

  const handleSelectTheme = async (themeId) => {
    const numericId = themeId.split("/").pop();
    setSelectedTheme(numericId);
    setStepCompleted((p) => ({ ...p, theme: true }));
    updateProgress("theme", true, numericId);

    const embedStatus = getAppEmbedStatus(numericId);
    updateProgress("appEmbed", !!embedStatus?.isAppEmbedActive);
    setStepCompleted((p) => ({
      ...p,
      appEmbed: !!embedStatus?.isAppEmbedActive,
    }));

    // Automatically check app block status for the selected theme
    setTimeout(async () => {
      try {
        const response = await fetch('/api/check-app-block', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ themeId: numericId })
        });
        
        const data = await response.json();
        if (data.success) {
          const hasAppBlock = data.hasAppBlock;
          setStepCompleted((p) => ({ ...p, appBlock: hasAppBlock }));
          updateProgress("appBlock", hasAppBlock);
        }
      } catch (err) {
        console.error("Failed to auto-check app block status:", err);
      }
    }, 1000); // Small delay to ensure theme selection is processed
  };

  const handleActivateEmbed = () => {
    if (!selectedTheme) return;
    const themeEditorUrl = `https://${shopDomain}/admin/themes/${selectedTheme}/editor?context=apps&template=product&activateAppId=019a6ca9-490b-7b73-9d76-1da0a4ed55fa/multi-inventory`;
    window.open(themeEditorUrl, "_blank");
    [5000, 10000, 15000].forEach((delay) =>
      setTimeout(refreshAppEmbedStatus, delay)
    );
  };

  const handleAddAppBlock = () => {
    if (!stepCompleted.appEmbed) return;
    
    const appBlockUrl = `https://${shopDomain}/admin/themes/current/editor?template=product&addAppBlockId=019a6ca9-490b-7b73-9d76-1da0a4ed55fa/multi-inventory-pdp&target=mainSection`;
    window.open(appBlockUrl, "_blank");
    
    // Check app block status after some delay to allow user to add the block
    [10000, 20000, 30000].forEach((delay) =>
      setTimeout(checkAppBlockStatus, delay)
    );
  };

  const handleSetupWidget = () => {
    if (stepCompleted.appBlock) {
      setStepCompleted((p) => ({ ...p, widget: true }));
      updateProgress("widget", true);
      
      // Navigate to inventory settings page after setting up widget
      window.location.href = "/app/inventory-setting";
    }
  };

  /* -------------------- UI -------------------- */
  return (
    <Page title="Setup Guide">
      <Card sectioned>
        <BlockStack gap="500">
          <Text variant="headingLg">Setup Progress</Text>
          <Text tone="subdued">
            Use this guide to set up Multi-Location Inventory.
          </Text>

          <BlockStack gap="200">
            <Text variant="headingMd">
              {completedCount} / {totalSteps} completed
            </Text>
            <div style={{ width: "20%" }}>
              <ProgressBar
                progress={(completedCount / totalSteps) * 100}
                size="small"
              />
            </div>
          </BlockStack>

          <Divider />

          {/* STEP 1: THEME SELECTION */}
          <BlockStack>
            <div onClick={() => toggleAccordion(0)} style={{ cursor: "pointer" }}>
              <InlineStack align="space-between" blockAlign="center">
                <InlineStack gap="200" blockAlign="center">
                  <Icon
                    source={stepCompleted.theme ? CheckCircleIcon : AlertTriangleIcon}
                    tone={stepCompleted.theme ? "success" : "warning"}
                  />
                  <Text variant="headingMd">Theme selection</Text>
                </InlineStack>
              </InlineStack>
            </div>

            <Collapsible open={openIndex === 0}>
              <BlockStack gap="300" paddingBlock="300">
                <Banner tone="info">
                  Select the theme and activate App Embed + Product Block features.
                </Banner>

                {selectedTheme && (
                  <Banner tone="success">
                    <InlineStack align="space-between">
                      <Text>
                        Selected Theme ID: <strong>{selectedTheme}</strong>
                      </Text>
                      {getAppEmbedStatus(selectedTheme)?.isAppEmbedActive && (
                        <Badge tone="success">App Embed Active</Badge>
                      )}
                    </InlineStack>
                  </Banner>
                )}

                {loading ? (
                  <Spinner accessibilityLabel="Loading themes" size="large" />
                ) : (
                  <BlockStack gap="300">
                    {themes.length ? (
                      themes.map((t) => {
                        const embed = getAppEmbedStatus(t.id);
                        return (
                          <InlineStack key={t.id} align="space-between">
                            <RadioButton
                              label={`${t.name}${t.role === "MAIN" ? " (Live)" : ""}`}
                              checked={selectedTheme === t.id.split("/").pop()}
                              id={t.id}
                              name="theme"
                              onChange={() => handleSelectTheme(t.id)}
                            />
                            {embed?.isAppEmbedActive && (
                              <Badge tone="success">Active</Badge>
                            )}
                          </InlineStack>
                        );
                      })
                    ) : (
                      <Text>No themes found</Text>
                    )}
                  </BlockStack>
                )}
                <Link removeUnderline>Skip this step</Link>
              </BlockStack>
            </Collapsible>
          </BlockStack>

          <Divider />

          {/* STEP 2: ACTIVATE APP EMBED */}
          <BlockStack>
            <div onClick={() => toggleAccordion(1)} style={{ cursor: "pointer" }}>
              <InlineStack align="space-between" blockAlign="center">
                <InlineStack gap="200" blockAlign="center">
                  <Icon
                    source={stepCompleted.appEmbed ? CheckCircleIcon : AlertTriangleIcon}
                    tone={stepCompleted.appEmbed ? "success" : "warning"}
                  />
                  <Text variant="headingMd">Activate app embed</Text>
                </InlineStack>
              </InlineStack>
            </div>

            <Collapsible open={openIndex === 1}>
              <BlockStack gap="300" paddingBlock="300">
                {!selectedTheme && (
                  <Banner tone="warning">Select a theme first</Banner>
                )}
                {selectedTheme && getAppEmbedStatus(selectedTheme)?.isAppEmbedActive && (
                  <Banner tone="success">
                    App embed is already active for this theme
                  </Banner>
                )}

                <InlineStack gap="200">
                  <Button
                    variant="primary"
                    disabled={!selectedTheme}
                    onClick={handleActivateEmbed}
                  >
                    {getAppEmbedStatus(selectedTheme)?.isAppEmbedActive
                      ? "Manage app embed"
                      : "Activate app embed"}
                  </Button>
                  <Button variant="secondary" onClick={refreshAppEmbedStatus}>
                    Check Status
                  </Button>
                  <Link removeUnderline>Skip this step</Link>
                </InlineStack>
              </BlockStack>
            </Collapsible>
          </BlockStack>

          <Divider />

          {/* STEP 3: ADD APP BLOCK */}
          <BlockStack>
            <div onClick={() => toggleAccordion(2)} style={{ cursor: "pointer" }}>
              <InlineStack align="space-between" blockAlign="center">
                <InlineStack gap="200" blockAlign="center">
                  <Icon
                    source={stepCompleted.appBlock && stepCompleted.appEmbed ? CheckCircleIcon : AlertTriangleIcon}
                    tone={stepCompleted.appBlock && stepCompleted.appEmbed ? "success" : "warning"}
                  />
                  <Text variant="headingMd">Add app block</Text>
                </InlineStack>
              </InlineStack>
            </div>

            <Collapsible open={openIndex === 2}>
              <BlockStack gap="300" paddingBlock="300">
                {!stepCompleted.appEmbed && (
                  <Banner tone="warning">
                    Activate app embed before adding app block.
                  </Banner>
                )}
                {stepCompleted.appBlock && (
                  <Banner tone="success">
                    App block is already active for this theme
                  </Banner>
                )}
                <InlineStack gap="200">
                  <Button
                    variant="primary"
                    tone="positive"
                    disabled={!stepCompleted.appEmbed}
                    onClick={handleAddAppBlock}
                  >
                    Add app block
                  </Button>
                  <Link removeUnderline>Skip this step</Link>
                </InlineStack>
              </BlockStack>
            </Collapsible>
          </BlockStack>

          <Divider />

          {/* STEP 4: SETUP WIDGET */}
          <BlockStack>
            <div onClick={() => toggleAccordion(3)} style={{ cursor: "pointer" }}>
              <InlineStack align="space-between" blockAlign="center">
                <InlineStack gap="200" blockAlign="center">
                  <Icon
                    source={stepCompleted.widget ? CheckCircleIcon : AlertTriangleIcon}
                    tone={stepCompleted.widget ? "success" : "warning"}
                  />
                  <Text variant="headingMd">Setup product widget</Text>
                </InlineStack>
              </InlineStack>
            </div>

            <Collapsible open={openIndex === 3}>
              <BlockStack gap="300" paddingBlock="300">
                {!stepCompleted.appBlock && (
                  <Banner tone="warning">
                    Add app block before setting up the widget.
                  </Banner>
                )}
                <InlineStack gap="200">
                  <Button
                    variant="primary"
                    tone="positive"
                    disabled={!stepCompleted.appBlock}
                    onClick={handleSetupWidget}
                  >
                    Setup product widget
                  </Button>
                  <Link removeUnderline>Skip this step</Link>
                </InlineStack>
              </BlockStack>
            </Collapsible>
          </BlockStack>
        </BlockStack>
      </Card>
    </Page>
  );
}
