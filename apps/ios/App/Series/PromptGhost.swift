import SwiftUI

/// Flat loading placeholder reserving the exact `SeenBeforePrompt` height
/// (`PromptCard` + `HeroSkeleton` on web) without `PanelGlass`, edge highlights,
/// or redacted text pills.
struct PromptGhost: View {
    var topPadding: CGFloat = 0
    var pulse = true

    @Environment(\.kitWide) private var kitWide
    @Environment(\.dynamicTypeSize) private var typeSize

    static func height(wide: Bool) -> CGFloat {
        wide ? 60 : 104
    }

    var body: some View {
        let wide = kitWide && typeSize < .xxLarge
        let shape = RoundedRectangle(cornerRadius: 16, style: .continuous)
        shape
            .fill(.white.opacity(0.05))
            .overlay {
                shape.strokeBorder(.white.opacity(0.10), lineWidth: 1)
            }
            .frame(maxWidth: .infinity)
            .frame(height: Self.height(wide: wide))
            .ghostPulse(pulse)
            .padding(.top, topPadding)
            .accessibilityHidden(true)
    }
}
