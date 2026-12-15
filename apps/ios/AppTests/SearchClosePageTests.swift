import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// Search opened from the tab bar and closed with nothing typed gives
    /// back the page it covered: the same page on show, drawn, where it was
    /// scrolled to, in every pose. 12 Dec, the owner's Duo closed: a series
    /// page, Search, Close, and the window was black but for the bars.
    /// Opened from its tab, the tab controller moves to Search's empty tab;
    /// only the shell can send it back. A test window's tab controller hears
    /// a tap only as a set `selectedTab`, so the real tap's timing (the shell
    /// must answer after the tap has ended) is the UI test's,
    /// `SearchCloseKeepsPageTests`.
    @MainActor
    struct SearchClosePageTests {
        enum Page: String, CaseIterable, Sendable {
            case home, discover, library, series, person

            var tab: AppTab {
                switch self {
                case .home: .home
                case .discover: .discover
                case .library, .series, .person: .library
                }
            }

            var title: String {
                switch tab {
                case .home: "Home"
                case .discover: "Discover"
                case .library, .search: "Library"
                }
            }
        }

        /// The card's Close and the dim (`SearchOverlay.dismiss`), and the
        /// tab bar's Search circle tapped again.
        enum Closing: String, CaseIterable {
            case close, searchTab
        }

        @Test(arguments: Page.allCases)
        func closingSearchGivesThePageBack(_ page: Page) async throws {
            for pose in [SnapshotWindow.closed, SnapshotWindow.tall, SnapshotWindow.wide] {
                try await check(page, pose: pose)
            }
        }

        private func check(_ page: Page, pose: SnapshotWindow.Pose) async throws {
            let model = DemoServices.model(.signedIn)
            await model.refresh()
            let search = SearchState(defaults: try #require(UserDefaults(suiteName: "close-\(UUID().uuidString)")))
            let library = LibraryNavigation(selection: page == .library ? .history : .watching)
            switch page {
            case .series: library.path.append(SeriesRoute(id: 153312, source: "test", zoom: false))
            case .person: library.path.append(PersonRoute(id: 17_419, name: "Sylvester Stallone"))
            default: break
            }
            let root = ShellView(initialTab: page.tab, library: library, search: search).environment(model)
            let window = try SnapshotWindow.show(root, in: pose)
            defer {
                search.close()
                window.endEditing(true)
                window.isHidden = true
            }
            let label = "\(page.rawValue) \(pose.name)"
            let landed = await SnapshotWindow.frames(until: {
                Self.pageScroll(in: window).map { $0.contentSize.height > $0.bounds.height + 200 } ?? false
            }, limit: 900)
            try #require(landed, "\(label): the page never landed")
            await SnapshotWindow.settle()
            let scroll = try #require(Self.pageScroll(in: window))
            scroll.setContentOffset(CGPoint(x: 0, y: 180), animated: false)
            await SnapshotWindow.settle()
            let drawn = try Self.brightPixels(in: SnapshotWindow.draw(window))
            try #require(drawn > 2000, "\(label): the probe sees too little of the page (\(drawn) bright pixels)")

            for closing in Closing.allCases {
                let step = "\(label) \(closing.rawValue)"
                try SimulatorKeyboard.allowFullHeight()
                LayoutProbe.counts = [:]
                let watch = MainThreadWatch(step)
                let tabs = try #require(ShellTabs.controller(in: window))
                let searchTab = try #require(tabs.tabs.first { $0.title == "Search" })
                let allowed = tabs.delegate?.tabBarController?(tabs, shouldSelectTab: searchTab)
                #expect(allowed == false, "\(step): SearchTabInterceptor did not block switching to Search's empty tab (would flash black)")
                #expect(ShellTabs.selected(in: window) == page.title, "\(step): selectedTab left \(page.title) synchronously on tap")
                #expect(search.isOpen, "\(step): tapping the Search tab didn't open Search synchronously")
                #expect((LayoutProbe.counts[.shellBody] ?? 0) == 0, "\(step): tapping the Search tab re-ran ShellView.body")
                let immediatePixels = try Self.brightPixels(in: SnapshotWindow.draw(window))
                #expect(immediatePixels > 500, "\(step): window flashed black immediately on Search tap (\(immediatePixels) bright pixels)")
                await SnapshotWindow.frames(45)
                print("SEARCH TAP \(step): longest stall \(watch.stop().ms) ms, \(LayoutProbe.counts)")
                #expect(ShellTabs.selected(in: window) == page.title, "\(step): under Search the tab on show is \(ShellTabs.selected(in: window) ?? "none")")

                switch closing {
                case .close:
                    withAnimation(.snappy(duration: 0.24)) {
                        search.close()
                    }
                    window.endEditing(true)
                case .searchTab:
                    ShellTabs.select("Search", in: window)
                }
                #expect(await SnapshotWindow.frames(until: { !search.isOpen }, limit: 60), "\(step): Search didn't close")
                await SnapshotWindow.frames(45)

                let selected = ShellTabs.selected(in: window)
                print("SEARCH CLOSE \(step): tab on show \(selected ?? "none")")
                #expect(selected == page.title, "\(step): the tab on show is \(selected ?? "none"), not \(page.title)")
                let now = Self.pageScroll(in: window)
                #expect(now === scroll, "\(step): the page's scroll view isn't the one on show")
                #expect(scroll.window === window, "\(step): the page left the window")
                let shown = sequence(first: scroll as UIView, next: { $0.superview }).allSatisfy { !$0.isHidden && $0.alpha > 0.01 }
                #expect(shown, "\(step): the page or a view around it is hidden")
                #expect(abs(scroll.contentOffset.y - 180) < 1, "\(step): the page scrolled to \(scroll.contentOffset.y), not 180")
                let after = try Self.brightPixels(in: SnapshotWindow.draw(window))
                #expect(after * 2 > drawn, "\(step): \(after) bright pixels drawn, \(drawn) before Search")
            }
        }

        /// The page's scroll view in the tab on show: the one with the most
        /// to scroll.
        private static func pageScroll(in window: UIWindow) -> UIScrollView? {
            guard let view = ShellTabs.controller(in: window)?.selectedViewController?.view else { return nil }
            return SnapshotWindow.primaryScroll(in: view)
        }

        /// Pixels well above the dark ground (text, art, controls): a window
        /// whose page is gone draws almost none.
        private static func brightPixels(in image: UIImage) throws -> Int {
            let cg = try #require(image.cgImage)
            let width = cg.width, height = cg.height
            var bytes = [UInt8](repeating: 0, count: width * height * 4)
            let context = try #require(CGContext(
                data: &bytes, width: width, height: height, bitsPerComponent: 8, bytesPerRow: width * 4,
                space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue
            ))
            context.draw(cg, in: CGRect(x: 0, y: 0, width: width, height: height))
            var count = 0
            for index in stride(from: 0, to: bytes.count, by: 4) where max(bytes[index], bytes[index + 1], bytes[index + 2]) > 90 {
                count += 1
            }
            return count
        }
    }
}
