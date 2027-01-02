// expo-widgets writes one Swift file per widget but only adds them to Xcode when it
// creates the extension target. `prebuild --no-clean` keeps an existing ios/ folder,
// so a widget added later would not be compiled. This adds the missing files.
// Must come before expo-widgets in app.json: config mods run last-registered first.
const { withXcodeProject } = require('expo/config-plugins')

const TARGET = 'ExpoWidgetsTarget'

module.exports = function withWidgetSources(config, { widgets }) {
  return withXcodeProject(config, (cfg) => {
    const project = cfg.modResults
    const target = project.findTargetKey(TARGET)
    const group = project.findPBXGroupKey({ name: TARGET }) ?? project.findPBXGroupKey({ path: TARGET })
    if (!target || !group) throw new Error(`${TARGET} is missing from the Xcode project`)
    // Does nothing for a file the project already holds.
    for (const name of widgets) project.addSourceFile(`${name}.swift`, { target }, group)
    return cfg
  })
}
