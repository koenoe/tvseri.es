// swift-tools-version: 6.2
import PackageDescription

// Test-only: Point-Free's swift-snapshot-testing for the app's pose
// snapshots (AppTests). Nothing in the app links it.
let package = Package(
    name: "Snapshots",
    platforms: [.iOS("27.1")],
    products: [
        .library(name: "SnapshotSupport", targets: ["SnapshotSupport"]),
    ],
    dependencies: [
        .package(url: "https://github.com/pointfreeco/swift-snapshot-testing.git", exact: "1.19.7"),
    ],
    targets: [
        .target(
            name: "SnapshotSupport",
            dependencies: [
                .product(name: "SnapshotTesting", package: "swift-snapshot-testing"),
            ]
        ),
    ],
    swiftLanguageModes: [.v6]
)
