import Core
import Foundation
import SwiftUI
import Testing
@testable import tvseries

extension WindowSuites {
    /// Each Profile tab loading (its real components on the placeholder
    /// answer) against the same tab loaded (the demo member alex, his own
    /// profile), per Duo pose: every anchored block within 2 pt in x and
    /// width, in height unless only the answer can size it, and in y down to
    /// the first such block. Excluded, with the reason:
    /// - `overview-main` height (and y below it): the lanes' rows and the
    ///   circle's picks are the member's series, as many as the answer has;
    ///   `overview-favourites` and `overview-tail` heights: one tile per
    ///   favourite, the year's sentence and the picks as long as they are.
    /// - `library-tiles` height: one tile per series on the shelf.
    /// - `calendar-month` height: the placeholder draws today's month, the
    ///   demo answer a fixed month whose weeks can differ (a server answer
    ///   opens on today's month). `calendar-nodate` sits under it, and holds
    ///   one row per series: not compared.
    /// - `history-month-0` height: a day's rows are what was watched that day.
    /// - `circle-body` height: one row per person followed.
    @MainActor
    @Suite struct ProfileLoadingParityTests {
        private static let poses = [SnapshotWindow.closed, SnapshotWindow.tall, SnapshotWindow.wide]

        private struct Tab: Sendable {
            let section: String
            let keys: [String]
            let y: Set<String>
            let unsizedHeight: Set<String>
            /// The window alone when every anchor is on the first screen.
            var tallViewport = true
        }

        private nonisolated static let tabs: [Tab] = [
            Tab(
                section: "overview",
                keys: ["profile-header", "overview-main", "overview-favourites", "overview-recent", "overview-tail"],
                y: ["profile-header", "overview-main"],
                unsizedHeight: ["overview-main", "overview-favourites", "overview-tail"]
            ),
            Tab(
                section: "library",
                keys: ["profile-header", "library-shelves", "library-toolbar", "library-tiles", "library-tile"],
                y: ["profile-header", "library-shelves", "library-toolbar", "library-tiles", "library-tile"],
                unsizedHeight: ["library-tiles"]
            ),
            Tab(
                section: "calendar",
                keys: ["profile-header", "calendar-month"],
                y: ["profile-header", "calendar-month"],
                unsizedHeight: ["calendar-month"]
            ),
            Tab(
                section: "history",
                keys: ["profile-header", "history-month-0"],
                y: ["profile-header", "history-month-0"],
                unsizedHeight: ["history-month-0"]
            ),
            Tab(
                section: "circle",
                keys: ["profile-header", "circle-body", "circle-row"],
                y: ["profile-header", "circle-body"],
                unsizedHeight: ["circle-body"]
            ),
            Tab(
                section: "stats",
                keys: ["profile-header", "stats-years", "stats-glance"],
                y: ["profile-header", "stats-years", "stats-glance"],
                unsizedHeight: [],
                tallViewport: false
            ),
        ]

        @Test(arguments: tabs.map(\.section))
        func aTabsBlocksLandWhereTheirGhostsWere(_ name: String) async throws {
            let tab = try #require(Self.tabs.first { $0.section == name })
            let section = try #require(YouSection(rawValue: name))
            var misses: [String] = []
            let height = tab.tallViewport ? Self.pageHeight : nil
            for pose in Self.poses {
                let loadedModel = DemoServices.model(.signedIn)
                await loadedModel.refresh()
                let loadingModel = AppModel(services: Self.pendingServices())
                await loadingModel.refresh()
                let loaded = Self.onThePage(try await FrameParity.frames(of: Self.shell(section, model: loadedModel), in: pose, height: height))
                let loading = Self.onThePage(try await FrameParity.frames(of: Self.shell(section, model: loadingModel), in: pose, height: height, prefix: "placeholder-"))
                let found = FrameParity.misses(
                    loading: loading,
                    loaded: loaded,
                    keys: tab.keys,
                    y: tab.y,
                    unsizedHeight: tab.unsizedHeight
                ).map { "\(pose.name) \($0)" }
                misses += found
                if !found.isEmpty {
                    misses.append("\(pose.name) frames loading \(Self.dump(loading)) loaded \(Self.dump(loaded))")
                }
            }
            #expect(misses.isEmpty, "\(name): \(misses.joined(separator: "; "))")
        }

        private static func dump(_ frames: [String: CGRect]) -> String {
            frames.sorted { $0.value.minY < $1.value.minY }
                .map { "\($0.key)=\(Int($0.value.minY))+\(Int($0.value.height))" }
                .joined(separator: ",")
        }

        /// Taller than a tab's page: its lazy blocks all lay out.
        private static let pageHeight: CGFloat = 6000

        /// The frames in the page's own coordinates, the header at its 16 pt:
        /// a lazy stack keeps its scroll anchor while the tall test viewport
        /// lays it out, moving the whole page by a different amount per run.
        private static func onThePage(_ frames: [String: CGRect]) -> [String: CGRect] {
            guard let header = frames["profile-header"] else { return frames }
            let shift = Spacing.s16 - header.minY
            return frames.mapValues { $0.offsetBy(dx: 0, dy: shift) }
        }

        private static func shell(_ section: YouSection, model: AppModel) -> some View {
            NavigationStack {
                ProfileShellView(session: ProfileSession(username: "alex", region: "GB"), section: .constant(section))
                    .seriesNavigation()
                    .memberNavigation(path: .constant(NavigationPath()))
            }
            .environment(model)
        }

        /// Signed in as alex, whose profile never answers: the member is
        /// known (`/api/app/me`), every other read waits.
        private static func pendingServices() -> AppServices {
            let configuration = AppConfiguration([
                "TVSAPIHost": "www.tvseri.es",
                "TVSAuthHost": "auth.tvseri.es",
                "TVSKeychainGroup": "DEMO.es.tvseri.app",
                "CFBundleVersion": Bundle.main.object(forInfoDictionaryKey: "CFBundleVersion") as? String ?? "1",
            ])!
            return AppServices(
                configuration: configuration,
                tokens: InMemoryTokenStore(Tokens(accessToken: "demo", refreshToken: "demo", expiresAt: .distantFuture)),
                snapshots: FileSnapshotStore(directory: URL.temporaryDirectory.appending(path: "pending-\(UUID().uuidString)")),
                traces: SessionTraces(urlCache: URLCache(memoryCapacity: 0, diskCapacity: 0), notifications: NoNotifications(), consoleLog: nil),
                transport: PendingTransport()
            )
        }
    }
}

private struct NoNotifications: NotificationClearing {
    func removeAll() async {}
}

/// Answers who the member is; every other request waits an hour.
private struct PendingTransport: HTTPTransport {
    func send(_ request: URLRequest) async throws -> (Data, HTTPURLResponse) {
        guard let url = request.url else { throw URLError(.badURL) }
        if url.path() == "/api/app/me" {
            let body = #"{"email":"alex@example.com","id":"01STUBALEX0000000000000000","name":"Alex Example","region":"GB","username":"alex"}"#
            return (Data(body.utf8), HTTPURLResponse(url: url, statusCode: 200, httpVersion: nil, headerFields: ["Content-Type": "application/json"])!)
        }
        try await Task.sleep(for: .seconds(3600))
        throw URLError(.timedOut)
    }
}
