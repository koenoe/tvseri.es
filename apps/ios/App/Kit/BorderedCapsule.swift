import SwiftUI
import UIKit

/// The bordered capsule inside content (web's `pill-outline`, Guide · Buttons):
/// white/8 with a crisp 1.5 pt white/24 border, sharing `CapsuleSize` with
/// `PrimaryCapsule` (lg 48, md 40, sm 36, xs 32). Pressed white/14 at 0.96;
/// disabled at 30%. Sizes under 44 keep a 44 pt hit target without growing
/// their visual height.
struct BorderedCapsule: ButtonStyle {
    typealias Size = CapsuleSize

    var size: CapsuleSize = .sm
    /// The label leads with an icon: its side sits 2 tighter.
    var leadingIcon = true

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
            .foregroundStyle(.white)
            .padding(.leading, leadingIcon ? size.iconPadding : size.padding)
            .padding(.trailing, size.padding)
            .frame(minWidth: minHeight, minHeight: minHeight)
            .background(.white.opacity(configuration.isPressed ? 0.14 : 0.08), in: .capsule)
            .overlay(Capsule().strokeBorder(.white.opacity(0.24), lineWidth: 1.5))
            .padding(.vertical, reach)
            .contentShape(.rect)
            .padding(.vertical, -reach)
            .opacity(isEnabled ? 1 : 0.3)
            .scaleEffect(configuration.isPressed && !reduceMotion ? 0.96 : 1)
            .animation(.snappy(duration: 0.15), value: configuration.isPressed)
    }
}

extension ButtonStyle where Self == BorderedCapsule {
    static func borderedCapsule(_ size: CapsuleSize = .sm, leadingIcon: Bool = true) -> BorderedCapsule {
        BorderedCapsule(size: size, leadingIcon: leadingIcon)
    }
}
