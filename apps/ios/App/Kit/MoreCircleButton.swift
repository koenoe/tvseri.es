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

    @Environment(\.pose) private var pose
    @State private var frameBox = MoreButtonFrameBox()

    var body: some View {
        Button {
            action(frameBox.rect)
        } label: {
            Image(systemName: "ellipsis")
                .font(.system(size: 16, weight: .semibold))
                .foregroundStyle(.white)
        }
        .buttonStyle(.glassCircle(diameter, roomy: false))
        .modifier(WideMoreFrameObserver(enabled: pose == .wide, box: frameBox))
        .accessibilityLabel(accessibilityLabel)
    }
}

@MainActor
private final class MoreButtonFrameBox {
    var rect: CGRect = .zero
}

private struct WideMoreFrameObserver: ViewModifier {
    let enabled: Bool
    let box: MoreButtonFrameBox

    func body(content: Content) -> some View {
        if enabled {
            content.onGeometryChange(for: CGRect.self) { $0.frame(in: .global) } action: { box.rect = $0 }
        } else {
            content
        }
    }
}
