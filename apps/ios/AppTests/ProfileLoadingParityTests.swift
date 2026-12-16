import Core
import Foundation
import SwiftUI
import Testing
@testable import tvseries

extension WindowSuites {
    /// Each Library page loading (its real components on the placeholder
    /// answer) against the same page loaded, per Duo pose, for both
    /// Libraries: yours (alex, the tab's split view) and a member's (mara,
    /// `MemberLibrary` pushed over a stack): every anchored block within
    /// 2 pt in x and width, in height unless only the answer can size it,
    /// and in y down to the first such block, measured from the page's top
    /// (`library-page-top`). Excluded, with the reason:
    /// - `overview-main` height (and y below it): the lanes' rows and the
    ///   circle's picks are the member's series, as many as the answer has;
    ///   `overview-favourites` and `overview-tail` heights: one tile per
    ///   favourite, the year's sentence and the picks as long as they are.
    /// - The menu's identity lines, as wide as their words: their x, y and
    ///   height are `MemberLandingLoadingTests`', the bar's identity pill's
    ///   too (it hugs its words, as Slack's).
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
            let destination: LibraryDestination
            let keys: [String]
            let y: Set<String>
            let unsizedHeight: Set<String>
            /// The window alone when every anchor is on the first screen.
            var tallViewport = true
            /// Blocks that must draw in every pose, loaded and loading, so
            /// a page taller than the viewport can't pass by drawing less.
            var required: Set<String> = []
        }

        enum Whose: String, CaseIterable, Sendable {
            case yours, member
        }

        private nonisolated static let tabs: [String: Tab] = [
            "overview": Tab(
                destination: .overview,
                keys: [
                    "overview-main", "overview-match", "overview-watching-now",
                    "overview-favourites", "overview-recent", "overview-tail",
                ],
                y: ["overview-main", "overview-match", "overview-watching-now"],
                unsizedHeight: ["overview-main", "overview-favourites", "overview-tail"],
                required: ["overview-main", "overview-favourites", "overview-recent", "overview-tail"]
            ),
            "library": Tab(
                destination: .favourites,
                keys: ["library-tiles", "library-tile"],
                y: ["library-tiles", "library-tile"],
                unsizedHeight: ["library-tiles"]
            ),
            "calendar": Tab(
                destination: .calendar,
                keys: ["calendar-month", "calendar-week"],
                y: ["calendar-month", "calendar-week"],
                unsizedHeight: ["calendar-month"]
            ),
            "history": Tab(
                destination: .history,
                keys: ["history-month-0"],
                y: ["history-month-0"],
                unsizedHeight: ["history-month-0"]
            ),
            "circle": Tab(
                destination: .circle,
                keys: ["circle-body", "circle-row"],
                y: ["circle-body"],
                unsizedHeight: ["circle-body"]
            ),
            "stats": Tab(
                destination: .year,
                keys: ["stats-glance"],
                y: ["stats-glance"],
                unsizedHeight: [],
                tallViewport: false
            ),
        ]

        @Test(arguments: ["overview", "library", "calendar", "history", "circle", "stats"], Whose.allCases)
        func aPagesBlocksLandWhereTheirGhostsWere(_ name: String, _ whose: Whose) async throws {
            let tab = try #require(Self.tabs[name])
            var misses: [String] = []
            let height = tab.tallViewport ? Self.pageHeight : nil
            for pose in Self.poses {
                let loadedModel = DemoServices.model(.signedIn)
                await loadedModel.refresh()
                let loadingModel = AppModel(services: Self.pendingServices())
                await loadingModel.refresh()
                let loaded = try await Self.frames(of: Self.library(tab.destination, whose, model: loadedModel), in: pose, height: height, loading: false)
                let loading = try await Self.frames(of: Self.library(tab.destination, whose, model: loadingModel), in: pose, height: height, loading: true)
                // A block a pose doesn't draw (the strip's week open wide,
                // the year pills beside the sidebar) is in neither.
                let keys = tab.keys.filter { loaded[$0] != nil || loading[$0] != nil }
                if keys.isEmpty { misses.append("\(pose.name): none of \(tab.keys) drew") }
                for key in tab.required.sorted() where loaded[key] == nil || loading[key] == nil {
                    misses.append("\(pose.name): \(key) didn't draw (loaded \(loaded[key] != nil), loading \(loading[key] != nil))")
                }
                let found = FrameParity.misses(
                    loading: loading,
                    loaded: loaded,
                    keys: keys,
                    y: tab.y,
                    unsizedHeight: tab.unsizedHeight
                ).map { "\(pose.name) \($0)" }
                misses += found
                if !found.isEmpty {
                    misses.append("\(pose.name) frames loading \(Self.dump(loading)) loaded \(Self.dump(loaded))")
                }
            }
            #expect(misses.isEmpty, "\(name), \(whose): \(misses.joined(separator: "; "))")
        }

        /// Closed, the compact month draws no summary line under its name
        /// (owner on the Duo, 11 Dec), and its ghost has none either; held
        /// tall and open wide it stays, its ghost where it lands.
        @Test func theClosedCalendarHasNoMonthSummaryLineNorItsGhost() async throws {
            let key = "calendar-month-summary"
            var misses: [String] = []
            for pose in Self.poses {
                let loadedModel = DemoServices.model(.signedIn)
                await loadedModel.refresh()
                let loadingModel = AppModel(services: Self.pendingServices())
                await loadingModel.refresh()
                let loaded = try await Self.frames(of: Self.library(.calendar, .yours, model: loadedModel), in: pose, height: Self.pageHeight, loading: false)
                let loading = try await Self.frames(of: Self.library(.calendar, .yours, model: loadingModel), in: pose, height: Self.pageHeight, loading: true)
                if pose.name == SnapshotWindow.closed.name {
                    if loaded[key] != nil { misses.append("closed: the summary line is drawn") }
                    if loading[key] != nil { misses.append("closed: the summary's ghost is drawn") }
                } else if let ghost = loading[key], let real = loaded[key] {
                    // Its width is its words', the ghost's longer than the
                    // answer's: where it starts and the line it takes.
                    for (edge, a, b) in [("x", ghost.minX, real.minX), ("y", ghost.minY, real.minY), ("height", ghost.height, real.height)]
                    where abs(a - b) > FrameParity.tolerance {
                        misses.append("\(pose.name) \(edge): loading \(a) vs loaded \(b)")
                    }
                } else {
                    misses.append("\(pose.name): the summary line or its ghost is missing")
                }
            }
            #expect(misses.isEmpty, "\(misses.joined(separator: "; "))")
        }

        private static func dump(_ frames: [String: CGRect]) -> String {
            frames.sorted { $0.value.minY < $1.value.minY }
                .map { "\($0.key)=\(Int($0.value.minY))+\(Int($0.value.height))" }
                .joined(separator: ",")
        }

        /// Taller than a page: its lazy blocks all lay out.
        private static let pageHeight: CGFloat = 6000

        /// The page's frames, a block's ghost under its own name while
        /// loading, in the page's own coordinates (from `library-page-top`):
        /// a lazy stack keeps its scroll anchor while the tall test viewport
        /// lays it out, moving the whole page by a different amount per run.
        private static func frames(of view: some View, in pose: SnapshotWindow.Pose, height: CGFloat?, loading: Bool) async throws -> [String: CGRect] {
            _ = try await FrameParity.frames(of: view, in: pose, height: height)
            var frames: [String: CGRect] = [:]
            for (key, rect) in SnapshotFrames.frames where !key.hasPrefix("placeholder-") {
                frames[key] = rect
            }
            if loading {
                for (key, rect) in SnapshotFrames.frames where key.hasPrefix("placeholder-") {
                    frames[String(key.dropFirst("placeholder-".count))] = rect
                }
            }
            guard let top = frames["library-page-top"] else { return frames }
            return frames.mapValues { $0.offsetBy(dx: 0, dy: -top.minY) }
        }

        /// Yours: the tab's split view at the page. A member's: their
        /// Library pushed on a stack, as from Circle or Search.
        private static func library(_ destination: LibraryDestination, _ whose: Whose, model: AppModel) -> AnyView {
            switch whose {
            case .yours:
                let presenter = ProfilePresenter(session: ProfileSession(username: "alex", region: "GB"))
                return AnyView(
                    OwnerLibrary(navigation: LibraryNavigation(selection: destination), presenter: presenter)
                        .environment(model)
                )
            case .member:
                return AnyView(
                    MemberLibrary(
                        session: ProfileSession(username: "mara", region: "GB"),
                        navigation: LibraryNavigation(selection: destination)
                    )
                    .environment(model)
                )
            }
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
            let body = #"{"createdAt":"2024-11-03T10:00:00.000Z","email":"alex@example.com","id":"01STUBALEX0000000000000000","name":"Alex Example","region":"GB","username":"alex","welcomeSeen":true}"#
            return (Data(body.utf8), HTTPURLResponse(url: url, statusCode: 200, httpVersion: nil, headerFields: ["Content-Type": "application/json"])!)
        }
        try await Task.sleep(for: .seconds(3600))
        throw URLError(.timedOut)
    }
}
