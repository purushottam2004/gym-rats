const { withXcodeProject } = require('@expo/config-plugins')

// The home-screen name stays "Assets" (CFBundleDisplayName). The iOS binary
// cannot also be named Assets: on a case-insensitive disk the executable
// Assets.app/Assets is the same path as the bundled assets directory, and
// the Release bundle step fails with ENOTDIR.
const IOS_PRODUCT_NAME = 'AssetsApp'

function withIosProductName(config) {
  return withXcodeProject(config, (config) => {
    const configurations = config.modResults.pbxXCBuildConfigurationSection()
    for (const key of Object.keys(configurations)) {
      const buildSettings = configurations[key].buildSettings
      if (!buildSettings?.PRODUCT_NAME) continue
      const current = String(buildSettings.PRODUCT_NAME).replaceAll('"', '')
      if (current === 'Assets') {
        buildSettings.PRODUCT_NAME = IOS_PRODUCT_NAME
      }
    }
    return config
  })
}

module.exports = withIosProductName
