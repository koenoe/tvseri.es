import SwiftUI
import UIKit

/// The bordered capsule inside content (web's `pill-outline`, Guide · Buttons):
/// transparent at rest (`white/6` active, `white/12` pressed at 0.96) with a
/// crisp 2 pt `white/25` border (`white/35` active), sharing `CapsuleSize` with
/// `PrimaryCapsule` (lg 48, md 40, sm 36, xs 32). Disabled at 30%. Sizes under
/// 44 keep a 44 pt hit target without growing their visual height.
struct BorderedCapsule: ButtonStyle {
    typealias Size = CapsuleSize

    var size: CapsuleSize = .sm
    /// The label leads with an icon: its side sits 2 tighter.
    var leadingIcon = true
    /// Pressed/on toggle state (e.g. `On watchlist`): web's `bg-white/6`.
    var active = false
    /// Optional minimum width override (e.g. `WatchlistCapsule` 138 pt box).
    var minWidth: CGFloat?
    /// Expand to fill a proposed container box (e.g. equal-size button rows).
    var fullWidth = false

    @Environment(\.isEnabled) private var isEnabled
    @Environment(\.dynamicTypeSize) private var typeSize
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    func makeBody(configuration: Configuration) -> some View {
        let traits = UITraitCollection(preferredContentSizeCategory: UIContentSizeCategory(typeSize))
        let minHeight = UIFontMetrics(forTextStyle: size.textStyle.uiKit)
            .scaledValue(for: size.height, compatibleWith: traits)
        let reach = max(0, (44 - minHeight) / 2)
        let fillOpacity: Double = configuration.isPressed ? 0.12 : (active ? 0.06 : 0)
        configuration.label
            .kitFont(size.font, weight: .medium)
            .lineLimit(1)
            .foregroundStyle(.white)
            .padding(.leading, leadingIcon ? size.iconPadding : size.padding)
            .padding(.trailing, size.padding)
            .frame(
                minWidth: max(minHeight, minWidth ?? 0),
                maxWidth: fullWidth ? .infinity : nil,
                minHeight: minHeight,
                maxHeight: fullWidth ? .infinity : nil
            )
            .background(.white.opacity(fillOpacity), in: .capsule)
            .overlay(Capsule().strokeBorder(.white.opacity(active ? 0.35 : 0.25), lineWidth: 2))
            .padding(.vertical, reach)
            .contentShape(.rect)
            .padding(.vertical, -reach)
            .opacity(isEnabled ? 1 : 0.3)
            .scaleEffect(configuration.isPressed && !reduceMotion ? 0.96 : 1)
            .animation(.snappy(duration: 0.15), value: configuration.isPressed)
    }
}

extension ButtonStyle where Self == BorderedCapsule {
    static func borderedCapsule(
        _ size: CapsuleSize = .sm,
        leadingIcon: Bool = true,
        active: Bool = false,
        minWidth: CGFloat? = nil,
        fullWidth: Bool = false
    ) -> BorderedCapsule {
        BorderedCapsule(size: size, leadingIcon: leadingIcon, active: active, minWidth: minWidth, fullWidth: fullWidth)
    }
}
