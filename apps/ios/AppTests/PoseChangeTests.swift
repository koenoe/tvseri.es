import Core
import SwiftUI
import Testing
import UIKit
@testable import tvseries

/// The suites that put a window on screen take turns: two key windows must
/// never interleave across a suspension.
@Suite(.serialized) enum WindowSuites {}

extension WindowSuites {
    /// Folding is a layout change, not a reload (DESIGN.md, One view tree across
    /// poses): Home and the series page are shown closed, the window then opens
    /// wide and folds back, and the demo stack must hear no second request.
    @MainActor
    struct PoseChangeTests {
        enum Screen: CaseIterable, Sendable {
            case home, series
        }

        @Test(arguments: Screen.allCases)
        func aPoseChangeReloadsNothing(_ screen: Screen) async throws {
            let log = RequestLog()
            let model = AppModel(services: DemoServices.services(.signedOut, log: log))
            let root = Group {
                switch screen {
                case .home: HomeRoot()
                case .series: NavigationStack { SeriesScreen(id: 136_315) }
                }
            }
            .environment(model)
            .windowLayout()
            let controller = UIHostingController(rootView: root)
            let scene = try #require(UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }.first)
            let window = UIWindow(windowScene: scene)
            window.frame = CGRect(x: 0, y: 0, width: 466, height: 678)
            window.rootViewController = controller
            window.makeKeyAndVisible()
            defer { window.isHidden = true }
            try await Task.sleep(for: .seconds(2))
            let loaded = log.all
            #expect(!loaded.isEmpty, "the screen never asked for its answer")

            for size in [CGSize(width: 951, height: 669), CGSize(width: 669, height: 951), CGSize(width: 466, height: 678)] {
                window.frame = CGRect(origin: .zero, size: size)
                controller.view.layoutIfNeeded()
                try await Task.sleep(for: .seconds(1))
            }

            #expect(log.all == loaded, "folding asked the server again: \(log.all.dropFirst(loaded.count))")
        }
    }
}

/// The window's layout from its size, safe area and fold band.
struct WindowLayoutTests {
    @Test func closedAndTallStackTheirPanes() {
        let closed = WindowLayout(size: CGSize(width: 466, height: 618), insets: EdgeInsets(top: 60, leading: 0, bottom: 0, trailing: 0), foldBand: nil)
        #expect(closed.pose == .closed)
        #expect(closed.leadingPane == nil)
        #expect(!closed.wide)
        let tall = WindowLayout(size: CGSize(width: 669, height: 891), insets: EdgeInsets(top: 60, leading: 0, bottom: 0, trailing: 0), foldBand: nil)
        #expect(tall.pose == .tall)
        #expect(tall.leadingPane == nil)
    }

    @Test func openWideSplitsAtTheFoldBand() {
        // The board: content 32–455, the band 455–495.
        let wide = WindowLayout(size: CGSize(width: 951, height: 669), insets: EdgeInsets(), foldBand: 455)
        #expect(wide.pose == .wide)
        #expect(wide.wide)
        #expect(wide.leadingPane == 455 - Spacing.page)
    }

    @Test func withoutABandTheWindowsMiddleSplits() {
        // The closed display on its side: the sensor housing's inset leads.
        let side = WindowLayout(size: CGSize(width: 619, height: 445), insets: EdgeInsets(top: 0, leading: 59, bottom: 21, trailing: 0), foldBand: nil)
        #expect(side.pose == .wide)
        #expect(!side.wide)
        #expect(side.leadingPane == 678 / 2 - Spacing.foldGap / 2 - 59 - Spacing.page)
    }

    @Test func theKeyboardDoesntChangeThePose() {
        // The keyboard's inset is part of the window.
        let typing = WindowLayout(size: CGSize(width: 466, height: 300), insets: EdgeInsets(top: 60, leading: 0, bottom: 318, trailing: 0), foldBand: nil)
        #expect(typing.pose == .closed)
    }
}

/// The hero shade's one recipe: the same fractions at every size, and the
/// side tint growing with the box's shape.
struct HeroShadeRecipeTests {
    @Test func lengthsScaleWithTheHero() {
        let small = HeroShadeRecipe(.show, size: CGSize(width: 466, height: 520))
        let large = HeroShadeRecipe(.show, size: CGSize(width: 951, height: 669))
        #expect(small.reach == 200)
        #expect(small.blur == 44)
        #expect(abs(large.reach / 669 - small.reach / 520) < 0.0001)
        #expect(small.mask == large.mask)
    }

    @Test(arguments: [
        (CGSize(width: 466, height: 520), 0.0),
        (CGSize(width: 500, height: 500), 0.0),
        (CGSize(width: 700, height: 600), 0.5),
        (CGSize(width: 800, height: 600), 1.0),
        (CGSize(width: 951, height: 560), 1.0),
    ])
    func theSideTintFollowsTheBoxsShape(_ size: CGSize, _ strength: Double) {
        #expect(abs(HeroShadeRecipe.sideStrength(size) - strength) < 0.0001)
    }
}
