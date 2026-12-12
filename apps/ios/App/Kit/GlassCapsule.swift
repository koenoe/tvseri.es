import SwiftUI
import UIKit

/// Liquid Glass companion capsule to `PrimaryCapsule`, sharing `CapsuleSize`
/// metrics 1:1 so paired primary + glass buttons always match height,
/// padding, font scale, and hit-target reach across every Dynamic Type size.
struct GlassCapsule: ButtonStyle {
    var size: CapsuleSize = .md
    var leadingIcon = false
    var fullWidth = false

    @Environment(\.isEnabled) private var isEnabled
    @Environment(\.dynamicTypeSize) private var typeSize
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    func makeBody(configuration: Configuration) -> some View {
        let traits = UITraitCollection(preferredContentSizeCategory: UIContentSizeCategory(typeSize))
        let minHeight = UIFontMetrics(forTextStyle: size.textStyle.uiKit)
            .scaledValue(for: size.height, compatibleWith: traits)
        let reach = max(0, (44 - minHeight) / 2)
        configuration.label
            .kitFont(size.font, weight: .medium)
            .lineLimit(1)
            .foregroundStyle(.white.opacity(isEnabled ? 1 : 0.45))
            .padding(.leading, leadingIcon ? size.iconPadding : size.padding)
            .padding(.trailing, size.padding)
            .frame(minWidth: minHeight, maxWidth: fullWidth ? .infinity : nil, minHeight: minHeight)
            .glassEffect(.regular.interactive(), in: .capsule)
            .padding(.vertical, reach)
            .contentShape(.rect)
            .padding(.vertical, -reach)
            .scaleEffect(configuration.isPressed && !reduceMotion ? 0.96 : 1)
            .animation(.snappy(duration: 0.15), value: configuration.isPressed)
    }
}

extension ButtonStyle where Self == GlassCapsule {
    static var glassCapsule: GlassCapsule { GlassCapsule() }

    static func glassCapsule(
        _ size: CapsuleSize = .md,
        leadingIcon: Bool = false,
        fullWidth: Bool = false
    ) -> GlassCapsule {
        GlassCapsule(size: size, leadingIcon: leadingIcon, fullWidth: fullWidth)
    }
}
