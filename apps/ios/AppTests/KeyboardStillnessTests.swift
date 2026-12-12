import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

extension WindowSuites {
    /// Search's keyboard comes up over the page, never into it: the page
    /// under the overlay keeps its scroll view's frame, insets and offset
    /// while the keyboard shows (9 Dec: the closed Duo's page jumped up as
    /// Search opened). `ShellView`'s live test does this for the tabs; this
    /// one holds every full-screen root, the series page and the stand-in
    /// screens included, to the simulator's real keyboard, raised by a
    /// field outside the page.
    @MainActor
    struct KeyboardStillnessTests {
        enum Screen: String, CaseIterable, CustomTestStringConvertible {
            case home, series, library, signedOutLibrary, discover, message

            var testDescription: String { rawValue }

            var mode: DemoServices.Mode {
                self == .signedOutLibrary ? .signedOut : .signedIn
            }
        }

        @Test(arguments: Screen.allCases)
        func theKeyboardLeavesThePageWhereItWas(_ screen: Screen) async throws {
            let page = Self.root(screen).environment(DemoServices.model(screen.mode)).windowLayout()
            let (before, after) = try await Self.sampleAroundKeyboard(page)
            #expect(before == after, "\(screen): \(before) → \(after)")
        }

        /// The check sees the keyboard: a page that doesn't ignore it shrinks.
        @Test func aPageThatAvoidsTheKeyboardMoves() async throws {
            let (before, after) = try await Self.sampleAroundKeyboard(ScrollView { Color.white.frame(height: 2000) })
            #expect(before != after, "\(before) → \(after)")
        }

        @ViewBuilder private static func root(_ screen: Screen) -> some View {
            switch screen {
            case .home: HomeRoot()
            case .series: NavigationStack { SeriesScreen(id: DemoRecordedSeries.stickID) }
            case .library: LibraryRoot(navigation: LibraryNavigation())
            case .signedOutLibrary: LibraryRoot(navigation: LibraryNavigation())
            case .discover: DiscoverRoot()
            case .message:
                FullScreenMessage {
                    Text(verbatim: "Update tvseri.es")
                } action: {
                    Button {} label: { Text(verbatim: "Update") }
                }
            }
        }

        private struct Sample: Equatable, CustomStringConvertible {
            let frame: CGRect
            let inset: UIEdgeInsets
            let offset: CGPoint

            var description: String { "frame \(frame) inset \(inset) offset \(offset)" }

            static func == (a: Self, b: Self) -> Bool {
                abs(a.frame.minY - b.frame.minY) <= 1 && abs(a.frame.height - b.frame.height) <= 1
                    && abs(a.inset.bottom - b.inset.bottom) <= 1 && abs(a.inset.top - b.inset.top) <= 1
                    && abs(a.offset.y - b.offset.y) <= 1
            }
        }

        /// `page` in a closed window beside a one-point field; the page's
        /// scroll view (the tallest) before and with the field's keyboard up.
        private static func sampleAroundKeyboard(_ page: some View) async throws -> (Sample, Sample) {
            guard let scene = UIApplication.shared.connectedScenes.compactMap({ $0 as? UIWindowScene }).first else {
                throw SnapshotWindow.SnapshotError.noScene
            }
            let root = ZStack(alignment: .topLeading) {
                page
                TextField(text: .constant("")) { Text(verbatim: "Raise") }
                    .frame(width: 1, height: 1)
                    .opacity(0.01)
            }
            .tint(.white)
            let controller = UIHostingController(rootView: root)
            let window = SnapshotWindow.window(in: scene)
            window.frame = CGRect(origin: .zero, size: SnapshotWindow.closed.size)
            window.rootViewController = controller
            window.makeKeyAndVisible()
            defer { window.isHidden = true }
            try await Task.sleep(for: .milliseconds(600))

            let scroll = try #require(tallest(scrollViewsIn: window), "no page scroll view")
            let field = try #require(textField(in: window), "no field to raise the keyboard")
            let before = sample(scroll, in: window)

            let shown = Flag()
            let observer = NotificationCenter.default.addObserver(forName: UIResponder.keyboardDidShowNotification, object: nil, queue: .main) { _ in
                shown.value = true
            }
            defer { NotificationCenter.default.removeObserver(observer) }
            try SimulatorKeyboard.allowFullHeight()
            field.becomeFirstResponder()
            for _ in 0..<40 where !shown.value {
                try await Task.sleep(for: .milliseconds(50))
            }
            try #require(shown.value, "The simulator's keyboard didn't show")
            try await Task.sleep(for: .milliseconds(200))
            let after = sample(scroll, in: window)
            field.resignFirstResponder()
            try await Task.sleep(for: .milliseconds(400))
            return (before, after)
        }

        private final class Flag: @unchecked Sendable {
            var value = false
        }

        private static func sample(_ scroll: UIScrollView, in window: UIWindow) -> Sample {
            window.layoutIfNeeded()
            return Sample(frame: scroll.convert(scroll.bounds, to: window), inset: scroll.adjustedContentInset, offset: scroll.contentOffset)
        }

        private static func tallest(scrollViewsIn view: UIView) -> UIScrollView? {
            var best: UIScrollView?
            func visit(_ view: UIView) {
                if let scroll = view as? UIScrollView, scroll.bounds.height > (best?.bounds.height ?? 300) {
                    best = scroll
                }
                view.subviews.forEach(visit)
            }
            visit(view)
            return best
        }

        private static func textField(in view: UIView) -> UITextField? {
            if let field = view as? UITextField { return field }
            for subview in view.subviews {
                if let field = textField(in: subview) { return field }
            }
            return nil
        }
    }
}
