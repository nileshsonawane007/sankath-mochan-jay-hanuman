/**
 * Utility functions for generating Shopify URLs
 */

// App ID from shopify.app.toml
const APP_ID = "41658a1eb26057e4e7d4dbc69708cc8c";

/**
 * Generate a dynamic URL for the Shopify theme editor with app embed activation
 * @param {string} shopDomain - The shop domain (e.g., 'my-store.myshopify.com' or 'my-store')
 * @param {string} themeId - The theme ID (can include GraphQL prefix)
 * @param {Object} options - Additional options
 * @param {string} options.template - Template type (default: 'product')
 * @param {string} options.context - Context (default: 'apps')
 * @returns {string|null} - The generated URL or null if parameters are missing
 */
export function generateThemeEditorURL(shopDomain, themeId, options = {}) {
  if (!shopDomain || !themeId) {
    console.warn('generateThemeEditorURL: Missing required parameters');
    return null;
  }

  const {
    template = 'product',
    context = 'apps'
  } = options;

  // Clean the theme ID (remove GraphQL prefix if present)
  const cleanThemeId = themeId.replace('gid://shopify/Theme/', '');
  
  // Clean the shop domain (remove .myshopify.com if present)
  const cleanShopDomain = shopDomain.replace('.myshopify.com', '');

  return `https://admin.shopify.com/store/${cleanShopDomain}/themes/${cleanThemeId}/editor?context=${context}&template=${template}&activateAppId=${APP_ID}/app-embed`;
}

/**
 * Generate a URL for the Shopify theme customizer
 * @param {string} shopDomain - The shop domain
 * @param {string} themeId - The theme ID
 * @returns {string|null} - The generated URL or null if parameters are missing
 */
export function generateThemeCustomizerURL(shopDomain, themeId) {
  if (!shopDomain || !themeId) {
    console.warn('generateThemeCustomizerURL: Missing required parameters');
    return null;
  }

  const cleanThemeId = themeId.replace('gid://shopify/Theme/', '');
  const cleanShopDomain = shopDomain.replace('.myshopify.com', '');

  return `https://admin.shopify.com/store/${cleanShopDomain}/themes/${cleanThemeId}/customize`;
}

/**
 * Generate a URL for the Shopify theme settings
 * @param {string} shopDomain - The shop domain
 * @param {string} themeId - The theme ID
 * @returns {string|null} - The generated URL or null if parameters are missing
 */
export function generateThemeSettingsURL(shopDomain, themeId) {
  if (!shopDomain || !themeId) {
    console.warn('generateThemeSettingsURL: Missing required parameters');
    return null;
  }

  const cleanThemeId = themeId.replace('gid://shopify/Theme/', '');
  const cleanShopDomain = shopDomain.replace('.myshopify.com', '');

  return `https://admin.shopify.com/store/${cleanShopDomain}/themes/${cleanThemeId}`;
}

/**
 * Open a URL in a new tab with proper window features
 * @param {string} url - The URL to open
 * @param {Object} options - Window options
 */
export function openInNewTab(url, options = {}) {
  if (!url) {
    console.warn('openInNewTab: No URL provided');
    return;
  }

  const {
    windowName = '_blank',
    features = 'noopener,noreferrer'
  } = options;

  window.open(url, windowName, features);
}
