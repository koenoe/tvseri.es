import SwiftUI

/// One canonical floating `⋯` button across cards and rows (`DESIGN.md` Kit):
/// 40 pt interactive Liquid Glass circle inside a 44 pt hit target, 16 pt
/// semibold `ellipsis` glyph (matching the hero circles and Series toolbar `⋯`).
/// Open wide it hands its frame in the window to the action, so
/// `RemotePopoverOverlay` can morph out of the exact tapped button; the frame
/// is read at the tap (`WindowFrameReader`), never tracked while scrolling.
struct MoreCircleButton: View {
    static let defaultDiameter: CGFloat = 40
    /// Poster tiles, where 40 pt would cover too much of the poster, and
    /// beside a row's 32 pt eye (Out now), so the pair matches. Rows and
    /// cards otherwise take the default 40.
    static let compactDiameter: CGFloat = 32

    var diameter: CGFloat = Self.defaultDiameter
    var accessibilityLabel: String = "More actions"
    let action: (CGRect) -> Void

    @Environment(\.pose) private var pose
    @State private var anchor = WindowFrameReader()

    var body: some View {
        let wide = pose == .wide
        Button {
            action(wide ? anchor.frame : .zero)
        } label: {
            Image(systemName: "ellipsis")
                .font(.system(size: 16, weight: .semibold))
                .foregroundStyle(.white)
        }
        .buttonStyle(.glassCircle(diameter, roomy: false))
        .windowFrame(anchor, enabled: wide)
        .accessibilityLabel(accessibilityLabel)
    }
}
