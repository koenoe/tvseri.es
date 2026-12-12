import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// The page under Search holds still while Search opens, its keyboard
    /// rises and both go again, and the card's foot sits 8 pt above the
    /// keyboard (DESIGN.md, Search). 9 Dec: drawn as a layer of the shell's
    /// ZStack, the card's keyboard-riding size fed the ZStack's and the tabs
    /// slid up with the keyboard (19 pt closed, 5 held tall, 0.7 open wide);
    /// hence the second window it lived in until then. The live shell in a
    /// window of each pose, the simulator's real keyboard, and every layer of
    /// the page read on every display frame (`PageMotionProbe`).
    @MainActor
    struct SearchNoJumpTests {
        enum Scenario: String, CaseIterable, Sendable {
            case home, homeScrolled, discover, librarySignedIn, librarySignedOut

            var tab: AppTab {
                switch self {
                case .home, .homeScrolled: .home
                case .discover: .discover
                case .librarySignedIn, .librarySignedOut: .library
                }
            }
        }

        /// The run's first keyboard stalls the main thread for about a second
        /// as it loads; one unmeasured open takes that, so the first measured
        /// case sees its keyboard rise like the rest.
        private static var keyboardWarmed = false

        /// 1.2 s at 60 Hz is 72 frames; far fewer and the probe missed the
        /// keyboard's rise.
        private static let enoughFrames = 40

        @Test(arguments: Scenario.allCases)
        func thePageBeneathHoldsStillAndTheCardRidesTheKeyboard(_ scenario: Scenario) async throws {
            for pose in [SnapshotWindow.closed, SnapshotWindow.tall, SnapshotWindow.wide] {
                try await measure(pose: pose, scenario: scenario, label: "\(pose.name)-\(scenario.rawValue)")
            }
        }

        /// Opens Search over the live shell as Back to a typed search does
        /// (the tab bar's circle can't be tapped in a test window), checks the
        /// card above the keyboard, and closes it again, probing the page
        /// throughout. Each probe's frames go to `SNAPSHOT_DIR` as CSV.
        private func measure(pose: SnapshotWindow.Pose, scenario: Scenario, label: String) async throws {
            let scene = try #require(UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }.first)
            let model = DemoServices.model(scenario == .librarySignedOut ? .signedOut : .signedIn)
            await model.refresh()
            let search = SearchState(defaults: try #require(UserDefaults(suiteName: "nojump-\(UUID().uuidString)")))
            let root = ShellView(initialTab: scenario.tab, search: search)
                .environment(model)
                .windowLayout()
                .tint(.white)
            let controller = UIHostingController(rootView: root)
            let window = SnapshotWindow.window(in: scene)
            window.frame = CGRect(origin: .zero, size: pose.size)
            window.rootViewController = controller
            window.makeKeyAndVisible()
            defer {
                search.close()
                window.endEditing(true)
                window.isHidden = true
            }
            try await Task.sleep(for: .seconds(1.5))

            if !Self.keyboardWarmed {
                let warmWatch = CloseWatch(search)
                try SimulatorKeyboard.allowFullHeight()
                search.open(focus: true)
                warmWatch.arm()
                try await Task.sleep(for: .seconds(2.5))
                #expect(search.isOpen, "warm-up: Search closed itself while open:\n\(warmWatch.stacks.joined(separator: "\n--\n"))")
                warmWatch.stop()
                search.close()
                window.endEditing(true)
                try await Task.sleep(for: .seconds(1))
                Self.keyboardWarmed = true
            }

            let page = try #require(Self.selectedPage(in: window), "\(label): no tab page")
            if scenario == .homeScrolled {
                let scroll = try #require(PageMotionProbe.largestScroll(in: page), "\(label): no page scroll view")
                let target = min(260, max(0, scroll.contentSize.height - scroll.bounds.height))
                scroll.setContentOffset(CGPoint(x: 0, y: target), animated: false)
                try await Task.sleep(for: .milliseconds(300))
            }

            var opening = PageMotionProbe(page: page, window: window)
            var closer = CloseWatch(search)
            var stall = Duration.zero
            for attempt in 1...3 {
                opening = PageMotionProbe(page: page, window: window)
                try SimulatorKeyboard.allowFullHeight()
                let watch = MainThreadWatch(label)
                opening.start()
                withAnimation(.snappy(duration: 0.24)) {
                    search.open(focus: true)
                }
                closer = CloseWatch(search)
                closer.arm()
                try await Task.sleep(for: .seconds(1.2))
                opening.stop()
                stall = watch.stop()
                // A probe the machine starved of display frames saw too little
                // of the keyboard's rise to judge, so the open is measured
                // again: with other jobs on the Mac it got 28 of 72 frames
                // while the app's own longest stall was 199 ms (12 Dec). Only
                // when the app's stall explains under half the missing time:
                // a stall of the app's own fails at once.
                let missing = Duration.seconds(1.2) - .milliseconds(opening.frames.count * 1000 / 60)
                let starved = opening.frames.count < Self.enoughFrames && stall * 2 < missing
                guard starved, attempt < 3 else { break }
                closer.stop()
                search.close()
                window.endEditing(true)
                try await Task.sleep(for: .seconds(1))
            }

            let keyboard = try #require(opening.frames.last?.keyboard)
            #expect(keyboard > 120, "\(label): the keyboard never rose, so nothing was measured")
            #expect(opening.frames.count >= Self.enoughFrames, "\(label): only \(opening.frames.count) frames probed while opening; the main thread's longest stall \(stall)")
            try await Task.sleep(for: .milliseconds(300))
            #expect(search.isOpen, "\(label): Search closed itself while open:\n\(closer.stacks.joined(separator: "\n--\n"))")
            closer.stop()
            // The card's foot only where the keyboard is real: the simulator's
            // screen is the closed pose's, so a held tall or open wide test
            // window gets a keyboard whose notified frame and safe area
            // disagree (`SearchKeyboardRideTests`).
            if pose.size == SnapshotWindow.closed.size {
                let card = try await Self.settledCard(in: window, label: label)
                let foot = pose.size.height - keyboard - Spacing.s8
                if abs(card.maxY - foot) > 2 {
                    Self.write(SnapshotWindow.draw(window).pngData() ?? Data(), name: "\(label)-card.png")
                }
                #expect(abs(card.maxY - foot) <= 2, "\(label): card foot at \(card.maxY), keyboard top at \(pose.size.height - keyboard)")
            }

            let closing = PageMotionProbe(page: page, window: window)
            closing.start()
            withAnimation(.snappy(duration: 0.24)) {
                search.close()
            }
            try await Task.sleep(for: .seconds(1.2))
            closing.stop()

            Self.write(opening.csv, name: "\(label)-open.csv")
            Self.write(closing.csv, name: "\(label)-close.csv")
            #expect(opening.maxShift <= 0.5, "\(label) opening: moved \(opening.maxShift) pt (\(opening.worst.map(\.culprit) ?? ""))")
            #expect(closing.maxShift <= 0.5, "\(label) closing: moved \(closing.maxShift) pt (\(closing.worst.map(\.culprit) ?? ""))")
        }

        /// The card once two frames 100 ms apart agree: the first keyboard of
        /// a run can still be settling its height at the probe's end.
        private static func settledCard(in window: UIWindow, label: String) async throws -> CGRect {
            var last = try #require(SnapshotWindow.whiteCardBounds(in: SnapshotWindow.draw(window)), "\(label): no card")
            for _ in 0..<10 {
                try await Task.sleep(for: .milliseconds(100))
                let next = try #require(SnapshotWindow.whiteCardBounds(in: SnapshotWindow.draw(window)), "\(label): no card")
                if abs(next.maxY - last.maxY) < 0.5 { return next }
                last = next
            }
            return last
        }

        /// Whoever shuts Search while the test holds it open: the call stack
        /// of every write to `isOpen` after `arm()`, re-armed after each.
        nonisolated final class CloseWatch: @unchecked Sendable {
            private(set) var stacks: [String] = []
            private var watching = true
            private let search: SearchState

            @MainActor init(_ search: SearchState) { self.search = search }

            func stop() { watching = false }

            @MainActor func arm() {
                withObservationTracking { _ = search.isOpen } onChange: { [weak self] in
                    guard let self, self.watching else { return }
                    self.stacks.append(Thread.callStackSymbols.filter { $0.contains("tvseries") }.prefix(14).joined(separator: "\n"))
                    Task { @MainActor in self.arm() }
                }
            }
        }

        /// The view of the tab on show, inside the system's tab controller.
        private static func selectedPage(in window: UIWindow) -> UIView? {
            func find(_ controller: UIViewController) -> UITabBarController? {
                if let tabs = controller as? UITabBarController { return tabs }
                for child in controller.children {
                    if let found = find(child) { return found }
                }
                return nil
            }
            guard let root = window.rootViewController, let tabs = find(root) else { return nil }
            return tabs.selectedViewController?.view
        }

        private static func write(_ text: String, name: String) {
            write(Data(text.utf8), name: name)
        }

        private static func write(_ data: Data, name: String) {
            guard let folder = ProcessInfo.processInfo.environment["SNAPSHOT_DIR"] else { return }
            let url = URL(filePath: folder).appending(path: "search-nojump")
            try? FileManager.default.createDirectory(at: url, withIntermediateDirectories: true)
            try? data.write(to: url.appending(path: name))
        }
    }
}
