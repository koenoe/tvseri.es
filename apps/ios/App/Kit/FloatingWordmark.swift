import SwiftUI

extension View {
    /// Floats the `tvseri.es` wordmark top-left over full-bleed art, in one
    /// spot on every screen that shows it (Home's Spotlight, the signed-out
    /// You screen): on the bar row's centre line (`FloatingWordmark.top`).
    /// Measured from the screen's top by the window's safe area, never the
    /// screen's: Home's and You's differ (and neither has a navigation bar
    /// row: with no title or items it collapses).
    func floatingWordmark() -> some View {
        overlay(alignment: .topLeading) {
            FloatingWordmark()
                .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
                .ignoresSafeArea(.container, edges: .top)
        }
    }
}

/// 20 pt (24 open wide) at the page margin, centred on the row a
/// navigation bar's items take: the safe area's top plus the standard bar
/// row, the same rule in every pose (owner, 12 Dec, after the clock line
/// missed open wide: place by the safe area and the bar rows, never by the
/// status bar's contents, which no API reports and the location arrow can
/// shift). Home and the signed-out You screen have no bar row of their own
/// (with no title or items it collapses), and the wordmark scrolls up with
/// the art, so no system anchor carries it: never a
/// `ToolbarItem(.topBarLeading)`, which doesn't join the vertical bar
/// (closed it keeps an opaque top bar) and wouldn't scroll away.
struct FloatingWordmark: View {
    @Environment(\.pose) private var pose
    @Environment(\.windowSafeTop) private var windowSafeTop

    /// A navigation bar's row (UIKit's standard bar, 44 pt): its items are
    /// centred in it. `SignedOutScreenTests` holds it against a real
    /// toolbar item in every pose.
    static let barRow: CGFloat = 44

    /// The wordmark's top, from the screen's top, for a wordmark `height`
    /// tall: centred on the bar row under the window's top safe area.
    static func top(windowSafeTop: CGFloat, height: CGFloat) -> CGFloat {
        windowSafeTop + (barRow - height) / 2
    }

    var body: some View {
        let height: CGFloat = pose == .wide ? 24 : 20

        Image("BrandWordmark")
            .resizable()
            .aspectRatio(contentMode: .fit)
            .frame(height: height)
            .foregroundStyle(.white)
            .shadow(color: .black.opacity(0.35), radius: 8, y: 1)
            .recordsSnapshotFrame("wordmark")
            .padding(.leading, Spacing.page)
            .padding(.top, Self.top(windowSafeTop: windowSafeTop, height: height))
            .allowsHitTesting(false)
            .accessibilityHidden(true)
    }
}
