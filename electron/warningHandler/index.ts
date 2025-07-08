/**
 * Handle Qt warnings and other environment-specific configurations
 */
export const handleWarnings = () => {
  // Suppress Qt warnings for Windows
  process.env.QT_DEVICE_PIXEL_RATIO = "0";
  process.env.QT_AUTO_SCREEN_SCALE_FACTOR = "1";
  process.env.QT_SCALE_FACTOR = "1";
  process.env.QT_SCREEN_SCALE_FACTORS = "1";

  // Suppress other warnings if needed
  // process.env.ELECTRON_DISABLE_SECURITY_WARNINGS = 'true'
  // process.env.ELECTRON_ENABLE_LOGGING = 'false'
};
