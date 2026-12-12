import Core
import SwiftUI

/// Flat loading placeholder reserving the exact `SeenBeforePrompt` height
/// (`PromptCard` + `HeroSkeleton` on web) without `PanelGlass`, an edge
/// or redacted text pills.
///
/// When this series' last answer here had Your circle (`CircleRowHint`), the
/// card's circle slot is reserved too: the hairline and the row (12 + 1 +
/// 12 + 24, the web's `circle-card` slot).
struct PromptGhost: View {
    var seriesID: Int? = nil
    var topPadding: CGFloat = 0
    var pulse = true

    @Environment(AppModel.self) private var model: AppModel?
    @Environment(\.kitWide) private var kitWide
    @Environment(\.dynamicTypeSize) private var typeSize

    static func height(wide: Bool, circle: Bool = false) -> CGFloat {
        (wide ? 60 : 104) + (circle ? 49 : 0)
    }

    var body: some View {
        let wide = kitWide && typeSize < .xxLarge
        let circle: Bool = if let seriesID, let model,
            case .row = CircleLineSlot.reserve(model: model, seriesID: seriesID, me: nil, typeSize: typeSize) {
            true
        } else {
            false
        }
        let shape = RoundedRectangle(cornerRadius: 16, style: .continuous)
        // Flat, as the web's `FLAT`: no edge on a ghost.
        Ghost(shape: shape)
            .frame(maxWidth: .infinity)
            .frame(height: Self.height(wide: wide, circle: circle))
            .ghostPulse(pulse)
            .padding(.top, topPadding)
            .accessibilityHidden(true)
    }
}
