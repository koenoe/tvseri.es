import CoreGraphics
import SwiftUI
import Testing
@testable import tvseries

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

    /// Duo closed: the outer camera the device reports sets the wordmark's
    /// line; anywhere else its region is left out (snapshot windows report
    /// none, so `SignedOutScreenTests` can't reach this path).
    @Test func closedWithNoTopInsetKeepsTheCameraLine() {
        let closed = WindowLayout(size: CGSize(width: 400, height: 678), insets: EdgeInsets(top: 0, leading: 0, bottom: 34, trailing: 66), foldBand: nil, cameraLine: 60)
        #expect(closed.pose == .closed)
        #expect(closed.cameraLine == 60)
        let upright = WindowLayout(size: CGSize(width: 402, height: 778), insets: EdgeInsets(top: 62, leading: 0, bottom: 34, trailing: 0), foldBand: nil, cameraLine: 60)
        #expect(upright.cameraLine == nil)
        let tall = WindowLayout(size: CGSize(width: 669, height: 867), insets: EdgeInsets(top: 84, leading: 0, bottom: 0, trailing: 0), foldBand: nil, cameraLine: 60)
        #expect(tall.cameraLine == nil)
        let wide = WindowLayout(size: CGSize(width: 885, height: 669), insets: EdgeInsets(top: 0, leading: 0, bottom: 0, trailing: 66), foldBand: nil, cameraLine: 60)
        #expect(wide.cameraLine == nil)
    }

    /// The wordmark's top for each pose, as numbers measured on the Duo
    /// (DESIGN.md, Spotlight stage): closed centred on the reported camera
    /// (60 → 50 for a 20 pt mark) or the 48 pt fallback, open wide 46,
    /// held tall 0.56 of the top inset, another iPhone 12 under its inset.
    @MainActor @Test func theWordmarksTopFollowsEachPosesLine() {
        #expect(FloatingWordmark.top(pose: .closed, windowSafeTop: 0, height: 20, cameraLine: 60) == 50)
        #expect(FloatingWordmark.top(pose: .closed, windowSafeTop: 0, height: 20) == 38)
        #expect(FloatingWordmark.top(pose: .wide, windowSafeTop: 0, height: 24) == 34)
        #expect(abs(FloatingWordmark.top(pose: .tall, windowSafeTop: 84, height: 20) - 37.04) < 0.001)
        #expect(FloatingWordmark.top(pose: .closed, windowSafeTop: 62, height: 20, cameraLine: 60) == 74)
    }
}
