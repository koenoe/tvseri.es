import SwiftUI

extension View {
    /// Floats the `tvseri.es` wordmark top-left over full-bleed art, in one
    /// spot on every screen that shows it (Home's Spotlight, the signed-out
    /// You screen): on each pose's line (`FloatingWordmark.top`): closed the
    /// outer camera, open wide and held tall the clock and signal. Measured from the screen's top by the
    /// window's safe area, never the screen's: Home's and You's differ.
    func floatingWordmark() -> some View {
        overlay(alignment: .topLeading) {
            FloatingWordmark()
                .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
                .ignoresSafeArea(.container, edges: .top)
        }
    }
}

/// 20 pt (24 open wide) at the page margin (`Spacing.page`, 32 pt), aligned
/// with the top-right hardware/status anchor in every Duo pose (owner, 12 Dec):
/// - Duo closed (`windowSafeTop == 0`): aligned with the outer camera at the
///   top of the right-hand status pill (`windowCameraLine` from
///   `reservedRegions(kind: .occlusion)`, falling back to `closedCameraLine`,
///   48 pt — also matching the Library top bar's button/pill centre).
/// - Duo open wide (`windowSafeTop == 0`): inner display's smaller corner
///   radius puts the vertical bar clock at ~40 pt (without location arrow) to
///   51.6 pt (with location arrow); centred at `wideClockLine` (46 pt).
/// - Duo held tall (`pose == .tall`, `windowSafeTop` ≈ 84 pt): clock (47.8 pt)
///   and signal ring (45.9 pt) sit inside the top safe area at
///   `tallStatusFactor` (0.56 × `windowSafeTop`).
/// - Upright iPhone other than the Duo (`pose == .closed`, `windowSafeTop > 0`):
///   the clock sits top-left inside the safe area, so the wordmark sits
///   `Spacing.s12` below `windowSafeTop`.
///
/// Home and the signed-out You screen have no bar row of their own (with no
/// title or items it collapses), and the wordmark scrolls up with the art, so
/// never a `ToolbarItem(.topBarLeading)`, which doesn't join the vertical bar
/// and wouldn't scroll away.
struct FloatingWordmark: View {
    @Environment(\.pose) private var pose
    @Environment(\.windowSafeTop) private var windowSafeTop
    @Environment(\.windowCameraLine) private var windowCameraLine

    /// Measured outer-camera centre on Duo closed (top of the right-hand
    /// status capsule and level with the Library top bar's controls). Used
    /// when `reservedRegions(kind: .occlusion)` reports no active camera rect.
    static let closedCameraLine: CGFloat = 48
    /// Measured vertical-bar clock centre on Duo open wide (midpoint of ~40 pt
    /// without location arrow and 51.6 pt with it).
    static let wideClockLine: CGFloat = 46
    /// Fraction of `windowSafeTop` where Duo held tall centres its top-right
    /// clock (47.8 pt) and signal ring (45.9 pt) inside the ~84 pt safe area.
    static let tallStatusFactor: CGFloat = 0.56

    /// The wordmark's top, from the screen's top, for a wordmark `height` tall.
    static func top(pose: Pose, windowSafeTop: CGFloat, height: CGFloat, cameraLine: CGFloat? = nil) -> CGFloat {
        switch pose {
        case .wide:
            wideClockLine - height / 2
        case .tall:
            max(0, windowSafeTop * tallStatusFactor - height / 2)
        case .closed:
            if windowSafeTop > 0 {
                // Upright iPhone with a top-left clock / Dynamic Island.
                windowSafeTop + Spacing.s12
            } else {
                (cameraLine ?? closedCameraLine) - height / 2
            }
        }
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
            .padding(.top, Self.top(pose: pose, windowSafeTop: windowSafeTop, height: height, cameraLine: windowCameraLine))
            .allowsHitTesting(false)
            .accessibilityHidden(true)
    }
}
