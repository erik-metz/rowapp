/** Apple Watch app: starts an indoor rowing workout and mirrors the heart rate to the iPhone (Plan 11.2). */
/** @type {import('@bacons/apple-targets/app.plugin').ConfigFunction} */
module.exports = () => ({
  type: 'watch',
  name: 'RowAppWatch',
  displayName: 'RowApp',
  bundleIdentifier: '.watchkitapp',
  icon: '../../assets/icon.png',
  colors: { $accent: '#3fb6ff' },
  // watchOS 10 is the oldest with workout mirroring (Series 4/5 stop at 10.x).
  deploymentTarget: '10.0',
  frameworks: ['HealthKit'],
  entitlements: { 'com.apple.developer.healthkit': true },
});
