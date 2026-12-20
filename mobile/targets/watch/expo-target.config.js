/** Apple Watch app: starts an indoor rowing workout and mirrors the heart rate to the iPhone (Plan 11.2). */
/** @type {import('@bacons/apple-targets/app.plugin').ConfigFunction} */
module.exports = () => ({
  type: 'watch',
  name: 'RowAppWatch',
  displayName: 'RowApp',
  bundleIdentifier: '.watchkitapp',
  icon: '../../assets/icon.png',
  colors: { $accent: '#3fb6ff' },
  deploymentTarget: '11.0',
  frameworks: ['HealthKit'],
  entitlements: { 'com.apple.developer.healthkit': true },
});
