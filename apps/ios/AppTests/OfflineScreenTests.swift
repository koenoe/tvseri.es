import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// The offline page (owner, 19 Dec): four stills that take turns, and a
    /// page that comes back by itself.
    @MainActor
    struct OfflineScreenTests {
        private nonisolated static let snapshotDir = ProcessInfo.processInfo.environment["SNAPSHOT_DIR"]

        /// Every still the server names is in the app, and its words end
        /// inside the safe area in every pose. Writes `offline-<still>-<pose>.png`.
        @Test func everyStillDrawsInEveryPose() async throws {
            let scene = AppScenes.bundledFallback.offline
            for still in scene.stills {
                #expect(OfflineStill(rawValue: still.id) != nil, "\(still.id) isn't in the app")
                for pose in SnapshotWindow.all {
                    SnapshotFrames.frames = [:]
                    let root = OfflineScreen(scene: scene, still: still, page: .tabHome, busy: false) {}
                        .floatingWordmark()
                        .environment(DemoServices.model(.signedOut))
                    let window = try SnapshotWindow.show(root, in: pose)
                    defer { window.isHidden = true }
                    try await Task.sleep(for: .milliseconds(250))
                    let image = SnapshotWindow.draw(window)
                    let words = try #require(SnapshotFrames.frames["offline-words"])
                    #expect(words.maxY <= pose.size.height && words.maxX <= pose.size.width - pose.bar, "\(still.id) \(pose.name): \(words)")
                    if let dir = Self.snapshotDir {
                        let folder = URL(filePath: dir)
                        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
                        SnapshotPNG.write(image, to: folder.appending(path: "offline-\(still.id)-\(pose.name).png"))
                    }
                }
            }
        }

        /// The real pages with no connection and nothing kept: the offline
        /// page names each, stays while a try fails, and Try again brings
        /// the page once there's a connection.
        @Test(arguments: Page.allCases)
        func everyPageComesBack(_ page: Page) async throws {
            AccessibilityTree.enable()
            let outages = DemoOutages([.connection])
            let model = DemoServices.model(.signedIn, outages: outages)
            // As the shell does at launch.
            await model.refresh()
            let window = try SnapshotWindow.show(page.view.environment(model), in: SnapshotWindow.closed)
            defer { window.isHidden = true }
            let needs = page.needs + " needs a connection. It loads by itself once you’re back online."
            #expect(await Self.wait { AccessibilityTree.swipeOrder(in: window).contains(needs) }, "\(AccessibilityTree.swipeOrder(in: window))")
            // The first try of its own fails meanwhile: the page stays.
            try await Task.sleep(for: .milliseconds(400))
            #expect(AccessibilityTree.swipeOrder(in: window).contains(needs), "a failed try took the page away")

            let headlines = Set(model.scenes.offline.stills.map(\.headline))
            let shown = AccessibilityTree.swipeOrder(in: window).filter(headlines.contains)
            #expect(shown.count == 1)

            let deck = UserDefaults.standard.data(forKey: SceneDeck.Name.offline.rawValue)
            outages.heal()
            let button = try #require(AccessibilityTree.element(labelled: "Try again", in: window))
            #expect(button.accessibilityActivate())
            for step in 0..<10 {
                if page == .home, let dir = Self.snapshotDir {
                    SnapshotPNG.write(SnapshotWindow.draw(window), to: URL(filePath: dir).appending(path: "offline-return-\(step).png"))
                }
                try await Task.sleep(for: .milliseconds(80))
            }
            #expect(await Self.wait { AccessibilityTree.element(labelled: "Try again", in: window) == nil }, "\(AccessibilityTree.swipeOrder(in: window))")
            #expect(!AccessibilityTree.swipeOrder(in: window).contains(needs))
            #expect(UserDefaults.standard.data(forKey: SceneDeck.Name.offline.rawValue) == deck, "another still on its way out")
        }

        private static func wait(_ met: () -> Bool) async -> Bool {
            for _ in 0..<60 {
                if met() { return true }
                try? await Task.sleep(for: .milliseconds(50))
            }
            return met()
        }

        enum Page: String, CaseIterable {
            case discover, home, library, member, person, series, shelf

            var needs: String {
                switch self {
                case .discover: "Discover"
                case .home: "Home"
                case .library: "Your library"
                case .member: "This profile"
                case .person: "This person’s page"
                case .series: "This series"
                case .shelf: "Your library"
                }
            }

            @MainActor @ViewBuilder var view: some View {
                switch self {
                case .discover: NavigationStack { DiscoverScreen() }
                case .home: HomeRoot()
                case .library: LibraryRoot(navigation: LibraryNavigation())
                case .member: MemberLibrary(session: ProfileSession(username: "nina", region: "GB"), navigation: LibraryNavigation(selection: .overview))
                case .person: NavigationStack { PersonScreen(route: PersonRoute(id: 17_419, name: "Sylvester Stallone")) }
                case .series: NavigationStack { SeriesScreen(id: 136_315) }
                case .shelf: LibraryRoot(navigation: LibraryNavigation(selection: .watchlist))
                }
            }
        }
    }
}
