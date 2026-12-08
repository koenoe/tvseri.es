import SwiftUI

/// One canonical floating `⋯` button across cards and rows (`DESIGN.md` Kit):
/// 40 pt interactive Liquid Glass circle inside a 44 pt hit target, 16 pt
/// semibold `ellipsis` glyph (matching the hero circles and Series toolbar `⋯`).
/// Optionally reports its global frame so `RemotePopoverOverlay` can morph out
/// of the exact tapped button open wide.
struct MoreCircleButton: View {
    static let defaultDiameter: CGFloat = 40

    var diameter: CGFloat = Self.defaultDiameter
    var accessibilityLabel: String = "More actions"
    let action: (CGRect) -> Void

    @State private var frame: CGRect = .zero

    var body: some View {
        Button {
            action(frame)
        } label: {
            Image(systemName: "ellipsis")
                .font(.system(size: 16, weight: .semibold))
                .foregroundStyle(.white)
        }
        .buttonStyle(.glassCircle(diameter, roomy: false))
        .onGeometryChange(for: CGRect.self) { $0.frame(in: .global) } action: { frame = $0 }
        .accessibilityLabel(accessibilityLabel)
    }
}
