import SwiftUI

extension View {
    /// Floats the `tvseri.es` wordmark top-left over full-bleed art, in one
    /// spot on every screen that shows it (Home's Spotlight, the signed-out
    /// You screen): level with the system's top-right controls
    /// (`FloatingWordmark.controlLine`). Measured from the screen's top,
    /// never the screen's safe area: Home's and You's differ (and neither
    /// has a navigation bar row: with no title or items it collapses).
    func floatingWordmark() -> some View {
        overlay(alignment: .topLeading) {
            FloatingWordmark()
                .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
                .ignoresSafeArea(.container, edges: .top)
        }
    }
}

/// 20 pt (24 open wide) at the page margin, centred on the line of the
/// system's top-right controls. Never a `ToolbarItem(.topBarLeading)`: a
/// custom item doesn't join the vertical bar, so closed it keeps an opaque
/// top bar, and it wouldn't scroll up with the art.
struct FloatingWordmark: View {
    @Environment(\.pose) private var pose
    @Environment(\.windowSafeTop) private var windowSafeTop

    /// Closed and open wide the status bar is a pill at the top of the
    /// right-hand vertical bar, its clock the first control, centred this
    /// far down the screen. No API reports it (the window's top inset is 0
    /// there, the status bar frame 2 pt tall, and no reserved region covers
    /// it), so it's measured: 92.5 on the Duo simulator closed, 92 on the
    /// device.
    static let verticalBarClockLine: CGFloat = 92.5

    /// The centre line of the top-right controls, from the screen's top.
    /// Held tall the status bar runs across the top with its clock, Wi-Fi
    /// and battery on the right: its row is the window's top inset, so the
    /// line follows the real bar. With no top inset the status bar sits in
    /// the vertical bar.
    static func controlLine(windowSafeTop: CGFloat) -> CGFloat {
        windowSafeTop > 0 ? windowSafeTop / 2 : verticalBarClockLine
    }

    var body: some View {
        let height: CGFloat = pose == .wide ? 24 : 20
        let line = Self.controlLine(windowSafeTop: windowSafeTop)

        Image("BrandWordmark")
            .resizable()
            .aspectRatio(contentMode: .fit)
            .frame(height: height)
            .foregroundStyle(.white)
            .shadow(color: .black.opacity(0.35), radius: 8, y: 1)
            .recordsSnapshotFrame("wordmark")
            .padding(.leading, Spacing.page)
            .padding(.top, max(0, line - height / 2))
            .allowsHitTesting(false)
            .accessibilityHidden(true)
    }
}
