#!/bin/bash
# Forecourt: Car Dealer — archive (unsigned) and upload to App Store Connect, signed for
# distribution by Xcode with the World Work team. Copy this folder to ~/Downloads/forecourt/ios
# on the Mac and double-click. Bump CURRENT_PROJECT_VERSION in the project for every new upload.
cd "$HOME/Downloads/forecourt/ios"
LOG="$HOME/Downloads/forecourt-release.log"
exec > >(tee "$LOG") 2>&1
ARCHIVE="$HOME/Downloads/forecourt/build/Forecourt.xcarchive"
rm -rf "$HOME/Downloads/forecourt/build"; mkdir -p "$HOME/Downloads/forecourt/build"
xcodebuild -project Forecourt.xcodeproj -scheme Forecourt -configuration Release \
  -destination 'generic/platform=iOS' -archivePath "$ARCHIVE" \
  CODE_SIGNING_ALLOWED=NO CODE_SIGNING_REQUIRED=NO CODE_SIGN_IDENTITY="" PROVISIONING_PROFILE_SPECIFIER="" \
  archive 2>&1 | tail -30
[ ${PIPESTATUS[0]} -ne 0 ] && { echo "ARCHIVE FAILED"; exit 1; }
cat > /tmp/ForecourtUpload.plist <<'PLIST'
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>method</key><string>app-store-connect</string>
  <key>teamID</key><string>6TU82NKL53</string>
  <key>signingStyle</key><string>automatic</string>
  <key>uploadSymbols</key><true/>
  <key>destination</key><string>upload</string>
</dict></plist>
PLIST
xcodebuild -exportArchive -archivePath "$ARCHIVE" -exportOptionsPlist /tmp/ForecourtUpload.plist \
  -exportPath "$HOME/Downloads/forecourt/build/upload" -allowProvisioningUpdates 2>&1 | tail -40
echo "FINISHED"
