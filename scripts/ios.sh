#!/usr/bin/env bash
# Builds the native iOS/iPadOS app (SwiftUI + the shared Rust engine) on macOS. No signing needed.
#
#   ./scripts/ios.sh ipa          release/FluidNettest-iOS.ipa, unsigned, for AltStore / SideStore
#                                 (they sign it with your Apple ID when installing)
#   ./scripts/ios.sh xcode        release/FluidNettest-iOS-Xcode.zip: the Xcode project with the
#                                 Rust engine prebuilt as an xcframework, so it builds with Xcode alone
#   ./scripts/ios.sh check-xcode  unzips the Xcode zip and builds it with signing disabled
#
# With APPLE_TEAM_ID and an installed distribution certificate/profile it can also sign
# (see .github/workflows/release.yml, which uploads to TestFlight when those secrets exist).
source "$(dirname "$0")/_lib.sh"
[[ "$(uname)" == Darwin ]] || die "iOS builds need macOS with Xcode (or the GitHub macOS runner)."
have xcodebuild || die "Install Xcode from the App Store."
cmd="${1:-ipa}"
out="$ROOT/release"; mkdir -p "$out"
ios="$ROOT/ios"
core="$ROOT/crates/fnt-core"
v="$(version)"
build_no="$(node -p "const [a,b,c]=require('./package.json').version.split('-')[0].split('.').map(Number); a*1000000+b*1000+c")"

# The native SwiftUI app (ios/) calls the shared Rust engine through UniFFI. This builds the engine
# as a static library for devices and the simulator, wraps both in an xcframework with the C
# header, generates the Swift bindings, and generates the Xcode project with XcodeGen.
prepare() {
  have xcodegen || run brew install xcodegen
  rustup target add aarch64-apple-ios aarch64-apple-ios-sim >/dev/null
  for t in aarch64-apple-ios aarch64-apple-ios-sim; do
    run cargo rustc --manifest-path "$core/Cargo.toml" --release --lib --features ffi --target "$t" --crate-type staticlib
  done
  # Bindings come from the engine's own metadata, read from a host build.
  run cargo rustc --manifest-path "$core/Cargo.toml" --release --lib --features ffi --crate-type cdylib
  local gen="$ROOT/build/uniffi"; rm -rf "$gen"; mkdir -p "$gen/include"
  # Library mode reads the crate's metadata with `cargo metadata`, so it runs inside the crate.
  (cd "$core" && run cargo run --release --features bindgen --bin uniffi-bindgen -- \
    generate --library "$core/target/release/libfnt_core.dylib" --language swift --out-dir "$gen")
  cp "$gen/fnt_coreFFI.h" "$gen/include/"
  cp "$gen/fnt_coreFFI.modulemap" "$gen/include/module.modulemap"
  mkdir -p "$ios/FluidNettest/Generated"
  cp "$gen/fnt_core.swift" "$ios/FluidNettest/Generated/fnt_core.swift"
  rm -rf "$ios/Frameworks/FntCore.xcframework"; mkdir -p "$ios/Frameworks"
  run xcodebuild -create-xcframework \
    -library "$core/target/aarch64-apple-ios/release/libfnt_core.a" -headers "$gen/include" \
    -library "$core/target/aarch64-apple-ios-sim/release/libfnt_core.a" -headers "$gen/include" \
    -output "$ios/Frameworks/FntCore.xcframework"
  sed -i '' -e "s/MARKETING_VERSION: .*/MARKETING_VERSION: \"${v%%-*}\"/" -e "s/CURRENT_PROJECT_VERSION: .*/CURRENT_PROJECT_VERSION: \"$build_no\"/" "$ios/project.yml"
  (cd "$ios" && run xcodegen generate --quiet)
}

project() { echo "$1/FluidNettest.xcodeproj"; }
sch=FluidNettest

case "$cmd" in
  ipa)
    prepare
    proj="$(project "$ios")"
    run xcodebuild -project "$proj" -scheme "$sch" \
      -configuration Release -sdk iphoneos -destination generic/platform=iOS -derivedDataPath "$ROOT/build/ios" \
      CODE_SIGNING_ALLOWED=NO CODE_SIGNING_REQUIRED=NO CODE_SIGN_IDENTITY="" build -quiet
    app="$(find "$ROOT/build/ios/Build/Products" -name '*.app' -path '*iphoneos*' | head -1)"
    [[ -n "$app" ]] || die "No .app was built"
    rm -rf "$ROOT/build/ipa" && mkdir -p "$ROOT/build/ipa/Payload"
    cp -R "$app" "$ROOT/build/ipa/Payload/"
    (cd "$ROOT/build/ipa" && rm -f "$out/FluidNettest-iOS.ipa" && zip -qry -9 "$out/FluidNettest-iOS.ipa" Payload)
    ok "release/FluidNettest-iOS.ipa ($(du -h "$out/FluidNettest-iOS.ipa" | cut -f1))"
    ;;
  xcode)
    [[ -d "$ios/Frameworks/FntCore.xcframework" ]] || prepare
    stage="$ROOT/build/FluidNettest-iOS-Xcode"
    rm -rf "$stage" && mkdir -p "$stage"
    rsync -a --exclude build --exclude DerivedData --exclude '*.xcuserstate' --exclude xcuserdata "$ios/" "$stage/"
    cp docs/BUILD-iOS.md "$stage/BUILD-iOS.md"
    cp LICENSE "$stage/LICENSE"
    (cd "$ROOT/build" && rm -f "$out/FluidNettest-iOS-Xcode.zip" && zip -qry -9 "$out/FluidNettest-iOS-Xcode.zip" FluidNettest-iOS-Xcode)
    ok "release/FluidNettest-iOS-Xcode.zip ($(du -h "$out/FluidNettest-iOS-Xcode.zip" | cut -f1))"
    ;;
  check-xcode)
    tmp="$(mktemp -d)"
    unzip -q "$out/FluidNettest-iOS-Xcode.zip" -d "$tmp"
    proj="$(project "$tmp/FluidNettest-iOS-Xcode")"
    for sdk in iphoneos iphonesimulator; do
      run xcodebuild -project "$proj" -scheme "$sch" -configuration Debug -sdk "$sdk" \
        -derivedDataPath "$tmp/dd-$sdk" CODE_SIGNING_ALLOWED=NO build -quiet
      ok "The Xcode zip builds for $sdk with signing disabled"
    done
    rm -rf "$tmp"
    ;;
  testflight)
    # Signs with an Apple distribution certificate and uploads to App Store Connect / TestFlight.
    # Needs IOS_CERTIFICATE_P12 (base64), IOS_CERTIFICATE_PASSWORD, IOS_PROVISIONING_PROFILE
    # (base64), APPLE_TEAM_ID, ASC_KEY_ID, ASC_ISSUER_ID and ASC_KEY (the .p8 contents).
    [[ -d "$ios/Frameworks/FntCore.xcframework" ]] || prepare
    kc="$RUNNER_TEMP/fnt.keychain-db"; kp="$(openssl rand -hex 16)"
    security create-keychain -p "$kp" "$kc"; security set-keychain-settings -lut 3600 "$kc"; security unlock-keychain -p "$kp" "$kc"
    printf '%s' "$IOS_CERTIFICATE_P12" | base64 -d > "$RUNNER_TEMP/cert.p12"
    security import "$RUNNER_TEMP/cert.p12" -P "$IOS_CERTIFICATE_PASSWORD" -A -t cert -f pkcs12 -k "$kc"
    security list-keychains -d user -s "$kc" $(security list-keychains -d user | tr -d '"')
    mkdir -p "$HOME/Library/MobileDevice/Provisioning Profiles"
    printf '%s' "$IOS_PROVISIONING_PROFILE" | base64 -d > "$HOME/Library/MobileDevice/Provisioning Profiles/fluidnettest.mobileprovision"
    sed -i '' "s/^DEVELOPMENT_TEAM =.*/DEVELOPMENT_TEAM = $APPLE_TEAM_ID/" "$ios/Signing.xcconfig"
    proj="$(project "$ios")"
    run xcodebuild -project "$proj" -scheme "$sch" -configuration Release -sdk iphoneos -archivePath "$ROOT/build/FluidNettest.xcarchive" \
      -allowProvisioningUpdates archive -quiet
    cat > "$ROOT/build/ExportOptions.plist" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>method</key><string>app-store-connect</string>
  <key>teamID</key><string>$APPLE_TEAM_ID</string>
  <key>uploadSymbols</key><false/>
</dict></plist>
PLIST
    run xcodebuild -exportArchive -archivePath "$ROOT/build/FluidNettest.xcarchive" -exportOptionsPlist "$ROOT/build/ExportOptions.plist" -exportPath "$ROOT/build/signed"
    mkdir -p "$HOME/.appstoreconnect/private_keys"; printf '%s' "$ASC_KEY" > "$HOME/.appstoreconnect/private_keys/AuthKey_$ASC_KEY_ID.p8"
    run xcrun altool --upload-app -t ios -f "$(ls "$ROOT"/build/signed/*.ipa | head -1)" --apiKey "$ASC_KEY_ID" --apiIssuer "$ASC_ISSUER_ID"
    git checkout -- "$ios/Signing.xcconfig" 2>/dev/null || sed -i '' "s/^DEVELOPMENT_TEAM =.*/DEVELOPMENT_TEAM =/" "$ios/Signing.xcconfig"
    security delete-keychain "$kc"; rm -f "$RUNNER_TEMP/cert.p12" "$HOME/.appstoreconnect/private_keys/AuthKey_$ASC_KEY_ID.p8"
    ok "Uploaded to App Store Connect. It appears in TestFlight after Apple processes it."
    ;;
  *) die "Usage: ios.sh ipa|xcode|check-xcode|testflight" ;;
esac
