import SwiftUI

/// Liquid Glass companion capsule to `PrimaryCapsule`, sharing `CapsuleSize`
/// metrics 1:1 so paired primary + glass buttons always match height,
/// padding, font scale, and hit-target reach across every Dynamic Type size.
struct GlassCapsule: ButtonStyle {
    var size: CapsuleSize = .md
    var leadingIcon = false
    var fullWidth = false

    @Environment(\.isEnabled) private var isEnabled
    @Environment(\.dynamicTypeSize) private var typeSize

    func makeBody(configuration: Configuration) -> some View {
        let minHeight = size.scaledHeight(at: typeSize)
        configuration.label
            .kitFont(size.font, weight: .medium)
            .lineLimit(1)
            .foregroundStyle(.white.opacity(isEnabled ? 1 : 0.45))
            .padding(.leading, leadingIcon ? size.iconPadding : size.padding)
            .padding(.trailing, size.padding)
            .frame(minWidth: minHeight, maxWidth: fullWidth ? .infinity : nil, minHeight: minHeight)
            .glassEffect(.regular.interactive(), in: .capsule)
            .hitReach(from: minHeight)
            .kitPress(configuration.isPressed)
    }
}

extension ButtonStyle where Self == GlassCapsule {
    static func glassCapsule(
        _ size: CapsuleSize = .md,
        leadingIcon: Bool = false,
        fullWidth: Bool = false
    ) -> GlassCapsule {
        GlassCapsule(size: size, leadingIcon: leadingIcon, fullWidth: fullWidth)
    }
}
