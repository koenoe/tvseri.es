// swift-tools-version: 6.2
import PackageDescription

// The app's one image loader, behind `RemoteImage` and `ArtworkPrefetcher`:
// nothing else imports Kingfisher, so swapping it (Nuke, if posters stutter)
// touches this package only.
let package = Package(
    name: "Artwork",
    platforms: [.iOS("27.1")],
    products: [
        .library(name: "Artwork", targets: ["Artwork"]),
    ],
    dependencies: [
        .package(url: "https://github.com/onevcat/Kingfisher.git", exact: "8.17.1"),
    ],
    targets: [
        .target(
            name: "Artwork",
            dependencies: [
                .product(name: "Kingfisher", package: "Kingfisher"),
            ],
            swiftSettings: [
                .enableUpcomingFeature("NonisolatedNonsendingByDefault"),
                .enableUpcomingFeature("InferIsolatedConformances"),
                .enableUpcomingFeature("MemberImportVisibility"),
                .treatAllWarnings(as: .error),
            ]
        ),
    ],
    swiftLanguageModes: [.v6]
)
