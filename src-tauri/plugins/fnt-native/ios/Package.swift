// swift-tools-version:5.3
import PackageDescription

let package = Package(
  name: "tauri-plugin-fnt-native",
  platforms: [.iOS(.v14)],
  products: [
    .library(name: "tauri-plugin-fnt-native", type: .static, targets: ["tauri-plugin-fnt-native"])
  ],
  dependencies: [
    .package(name: "Tauri", path: "../.tauri/tauri-api")
  ],
  targets: [
    .target(name: "tauri-plugin-fnt-native", dependencies: [.byName(name: "Tauri")], path: "Sources")
  ]
)
