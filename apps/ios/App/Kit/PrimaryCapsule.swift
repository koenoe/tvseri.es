import SwiftUI
import UIKit

/// The one solid white capsule a screen may have (TOKENS.md §5): an ink label
/// on white, white/88 pressed, white/20 with a white/60 label when disabled.
/// Shares `CapsuleSize` with `BorderedCapsule` so companion primary and
/// bordered buttons match height and padding (e.g. `sm` 44 pt in Versus and
/// What's on, `lg` 48 pt full-width on full-screen CTAs).
struct PrimaryCapsule: ButtonStyle {
    var size: CapsuleSize = .lg
    var leadingIcon = false
    var fullWidth = true

    @Environment(\.isEnabled) private var isEnabled
    @Environment(\.dynamicTypeSize) private var typeSize
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @Environment(\.redactionReasons) private var redaction

    func makeBody(configuration: Configuration) -> some View {
        let traits = UITraitCollection(preferredContentSizeCategory: UIContentSizeCategory(typeSize))
        let minHeight = UIFontMetrics(forTextStyle: size.textStyle.uiKit)
            .scaledValue(for: size.height, compatibleWith: traits)
        let reach = max(0, (44 - minHeight) / 2)
        // On a placeholder answer it's a flat ghost (the web's `FLAT`).
        let ghost = redaction.contains(.placeholder)
        configuration.label
            .kitFont(size.font, weight: .medium)
            .lineLimit(1)
            .foregroundStyle(isEnabled ? Color(.ink) : .white.opacity(0.6))
            .opacity(ghost ? 0 : 1)
            .padding(.leading, leadingIcon ? size.iconPadding : size.padding)
            .padding(.trailing, size.padding)
            .frame(minWidth: minHeight, maxWidth: fullWidth ? .infinity : nil, minHeight: minHeight)
            .background(ghost ? .white.opacity(0.05) : fill(pressed: configuration.isPressed), in: .capsule)
            .padding(.vertical, reach)
            .contentShape(.rect)
            .padding(.vertical, -reach)
            .scaleEffect(configuration.isPressed && !reduceMotion ? 0.96 : 1)
            .animation(.snappy(duration: 0.15), value: configuration.isPressed)
    }

    private func fill(pressed: Bool) -> Color {
        guard isEnabled else { return .white.opacity(0.2) }
        return pressed ? .white.opacity(0.88) : .white
    }
}

extension ButtonStyle where Self == PrimaryCapsule {
    static var primaryCapsule: PrimaryCapsule { PrimaryCapsule() }

    static func primaryCapsule(
        _ size: CapsuleSize,
        leadingIcon: Bool = false,
        fullWidth: Bool = false
    ) -> PrimaryCapsule {
        PrimaryCapsule(size: size, leadingIcon: leadingIcon, fullWidth: fullWidth)
    }
}
