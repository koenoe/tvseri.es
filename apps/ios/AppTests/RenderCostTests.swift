import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// No page runs a live blur or a Core Image colour filter while it
    /// scrolls (DESIGN.md, Surfaces: the frost is baked once per picture
    /// and size, never a live `blur`, which re-runs on every scroll frame).
    /// Each page settles in a window, then every layer it drew is read for
    /// its filters: a `.blur` or `.brightness` anywhere in the content shows
    /// up as one, whatever view or file it's written in. Liquid Glass's
    /// backdrop (the system's own, on floating chrome) isn't a content
    /// filter and isn't counted.
    @MainActor
    struct RenderCostTests {
        enum Page: String, CaseIterable, CustomTestStringConvertible {
            case home, series, overview, library, calendar, history, stats, circle

            var testDescription: String { rawValue }
        }

        @Test(arguments: Page.allCases)
        func aPageScrollsWithoutLiveFilters(_ page: Page) async throws {
            for pose in [SnapshotWindow.closed, SnapshotWindow.wide] {
                let window = try SnapshotWindow.show(Self.root(page).environment(DemoServices.model(.signedIn)), in: pose)
                defer { window.isHidden = true }
                // The glass bakes off the main thread, then fades in.
                try await Task.sleep(for: .milliseconds(1500))
                let filters = Self.contentFilters(in: window.layer)
                #expect(filters.isEmpty, "\(page) \(pose.name): \(filters.joined(separator: ", "))")
            }
        }

        /// The audit sees the filters it's looking for.
        @Test func theAuditSeesABlurAndABrightness() async throws {
            let root = VStack {
                Color.red.frame(width: 80, height: 80).blur(radius: 6)
                Color.blue.frame(width: 80, height: 80).brightness(-0.2)
            }
            let window = try SnapshotWindow.show(root, in: SnapshotWindow.closed)
            defer { window.isHidden = true }
            try await Task.sleep(for: .milliseconds(300))
            let filters = Self.contentFilters(in: window.layer)
            #expect(filters.contains { $0.localizedCaseInsensitiveContains("blur") }, "\(filters)")
            #expect(filters.count >= 2, "\(filters)")
        }

        @ViewBuilder private static func root(_ page: Page) -> some View {
            switch page {
            case .home: HomeRoot()
            case .series: NavigationStack { SeriesScreen(id: DemoRecordedSeries.stickID) }
            case .overview: profile(.overview)
            case .library: profile(.library)
            case .calendar: profile(.calendar)
            case .history: profile(.history)
            case .stats: profile(.stats)
            case .circle: profile(.circle)
            }
        }

        private static func profile(_ section: YouSection) -> some View {
            NavigationStack {
                ProfileShellView(session: ProfileSession(username: "alex", region: "GB"), section: .constant(section))
                    .seriesNavigation()
                    .memberNavigation(path: .constant(NavigationPath()))
            }
        }

        /// Core Image filters that run over a content layer's pixels on every
        /// frame it changes: `.blur` and `.brightness`.
        private static let liveFilters: Set<String> = ["gaussianBlur", "colorBrightness"]

        /// The live filters on every layer under `layer` that draws content.
        /// The system's glass (its backdrop layers and their vibrancy) and an
        /// empty layer (a scroll edge effect at rest) don't count.
        private static func contentFilters(in layer: CALayer) -> [String] {
            var found: [String] = []
            let kind = String(describing: type(of: layer))
            let system = ["Backdrop", "SDF", "MultiLayer"].contains { kind.contains($0) }
            if !system, layer.bounds.width > 0, layer.bounds.height > 0 {
                for filter in layer.filters ?? [] {
                    let name = (filter as AnyObject).value(forKey: "name") as? String ?? String(describing: filter)
                    if liveFilters.contains(name) {
                        found.append("\(name) on \(kind) \(layer.bounds.size)")
                    }
                }
            }
            for sublayer in layer.sublayers ?? [] {
                found += contentFilters(in: sublayer)
            }
            return found
        }
    }
}
