#!/bin/sh
# Build the iOS app and upload it to TestFlight with the App Store Connect API key.
# Needs: Xcode, CocoaPods, the key at ~/.appstoreconnect/private_keys/AuthKey_$ASC_KEY_ID.p8, the local
# "Apple Distribution" certificate and the App Store profile "RowApp App Store" (see scripts/ExportOptions.plist).
# Bump "ios.buildNumber" in app.json before every upload.
set -eu
cd "$(dirname "$0")/.."
: "${ASC_KEY_ID:=J4TGRH5447}"
: "${ASC_ISSUER_ID:=29c1bfe0-93db-405b-93d8-89416e0e6e01}"
KEY="$HOME/.appstoreconnect/private_keys/AuthKey_$ASC_KEY_ID.p8"
AUTH="-allowProvisioningUpdates -authenticationKeyPath $KEY -authenticationKeyID $ASC_KEY_ID -authenticationKeyIssuerID $ASC_ISSUER_ID"

CI=1 npx expo prebuild --platform ios --clean
# shellcheck disable=SC2086
xcodebuild -workspace ios/RowApp.xcworkspace -scheme RowApp -configuration Release \
  -destination 'generic/platform=iOS' -archivePath ios/build/RowApp.xcarchive archive \
  CODE_SIGN_STYLE=Automatic $AUTH | tail -n 3
# shellcheck disable=SC2086
xcodebuild -exportArchive -archivePath ios/build/RowApp.xcarchive \
  -exportOptionsPlist scripts/ExportOptions.plist -exportPath ios/build/export $AUTH | tail -n 3
