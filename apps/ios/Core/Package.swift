// swift-tools-version: 6.2
import PackageDescription

// The app's non-UI half: models, the API client, auth and the screen cache.
// No UIKit or SwiftUI, so `swift test` runs on a Mac.
let package = Package(
    name: "Core",
    // macOS only so `swift test` runs on a Mac (and on CI's Xcode 27 runner).
    platforms: [.iOS("27.1"), .macOS(.v15)],
    products: [
        .library(name: "Core", targets: ["Core"]),
    ],
    dependencies: [
        .package(url: "https://github.com/square/Valet.git", exact: "5.1.1"),
        .package(url: "https://github.com/kean/Pulse.git", exact: "5.2.3"),
    ],
    targets: [
        .target(
            name: "Core",
            dependencies: [
                .product(name: "Valet", package: "Valet"),
                .product(name: "Pulse", package: "Pulse"),
            ],
            swiftSettings: swiftSettings
        ),
        .testTarget(
            name: "CoreTests",
            dependencies: ["Core"],
            // Read from disk by path (TEMPORARY until contract/ merges).
            exclude: ["TemporaryContract"],
            swiftSettings: swiftSettings
        ),
    ],
    swiftLanguageModes: [.v6]
)

// Match the app target's Approachable Concurrency, so an `async` function
// behaves the same in Core and in the app. No default MainActor isolation:
// Core is library code without UI.
var swiftSettings: [SwiftSetting] {
    [
        .enableUpcomingFeature("NonisolatedNonsendingByDefault"),
        .enableUpcomingFeature("InferIsolatedConformances"),
        .enableUpcomingFeature("MemberImportVisibility"),
        .treatAllWarnings(as: .error),
    ]
}
