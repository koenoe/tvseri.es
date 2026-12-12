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
    /// filter and isn't counted, nor is the Library's top bar (the system's
    /// own bar and its scroll edge: open wide the sidebar column's, and since
    /// 11 Dec the page's in every pose, which the menu button keeps
    /// horizontal, `LibraryPanelButton`; ACTION-AUDIT §2.6).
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
                let filters = Self.contentFilters(in: window.layer, window: window.layer, systemBar: Self.systemBar(page, in: pose))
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
            let filters = Self.contentFilters(in: window.layer, window: window.layer, systemBar: nil)
            #expect(filters.contains { $0.localizedCaseInsensitiveContains("blur") }, "\(filters)")
            #expect(filters.count >= 2, "\(filters)")
        }

        @ViewBuilder private static func root(_ page: Page) -> some View {
            switch page {
            case .home: HomeRoot()
            case .series: NavigationStack { SeriesScreen(id: DemoRecordedSeries.stickID) }
            case .overview: profile(.overview)
            case .library: profile(.watching)
            case .calendar: profile(.calendar)
            case .history: profile(.history)
            case .stats: profile(.year)
            case .circle: profile(.circle)
            }
        }

        /// Your Library at the page; a member's is the same tree.
        private static func profile(_ destination: LibraryDestination) -> some View {
            MemberLibrary(session: ProfileSession(username: "alex", region: "GB"), navigation: LibraryNavigation(selection: destination))
        }

        /// A Library page's top bar, the window's width at the bar's height
        /// (the sidebar column's included open wide); none elsewhere.
        private static func systemBar(_ page: Page, in pose: SnapshotWindow.Pose) -> CGRect? {
            switch page {
            case .home, .series: nil
            case .overview, .library, .calendar, .history, .stats, .circle: CGRect(x: 0, y: 0, width: pose.size.width, height: 80)
            }
        }

        /// Core Image filters that run over a content layer's pixels on every
        /// frame it changes: `.blur` and `.brightness`.
        private static let liveFilters: Set<String> = ["gaussianBlur", "colorBrightness"]

        /// The live filters on every layer under `layer` that draws content.
        /// The system's glass (its backdrop layers and their vibrancy) and an
        /// empty layer (a scroll edge effect at rest) don't count.
        private static func contentFilters(in layer: CALayer, window: CALayer, systemBar: CGRect?) -> [String] {
            var found: [String] = []
            let kind = String(describing: type(of: layer))
            // In the bar's band: no taller than it and starting inside it
            // (closed, the bar's layer sits under the status bar's inset).
            let frame = layer.convert(layer.bounds, to: window)
            let inSystemBar = systemBar.map { frame.height <= $0.height && frame.minY < $0.maxY && frame.maxX <= $0.maxX + 1 } ?? false
            let system = inSystemBar || ["Backdrop", "SDF", "MultiLayer"].contains { kind.contains($0) }
            if !system, layer.bounds.width > 0, layer.bounds.height > 0 {
                for filter in layer.filters ?? [] {
                    let name = (filter as AnyObject).value(forKey: "name") as? String ?? String(describing: filter)
                    if liveFilters.contains(name) {
                        found.append("\(name) on \(kind) \(layer.bounds.size)")
                    }
                }
            }
            for sublayer in layer.sublayers ?? [] {
                found += contentFilters(in: sublayer, window: window, systemBar: systemBar)
            }
            return found
        }
    }
}
