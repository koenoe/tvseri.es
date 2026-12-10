import SwiftUI
import UIKit

/// The bordered capsule inside content (web's `pill-outline`, Guide · Buttons):
/// subtle frosted tint (`white/5` at rest, `white/11` active, `white/14` pressed
/// at 0.96) with a crisp 1 pt `white/18` border (`white/30` active) and
/// `white/85` label (`white` active), matching Continue watching's "Your profile"
/// capsule across all Home and Series outline actions. Shares `CapsuleSize`
/// with `PrimaryCapsule` (lg 48, md/sm 44, xs 32). Disabled at 30%. Sizes
/// under 44 keep a 44 pt hit target without growing their visual height.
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
    /// The label's token where the web sets its own on a smaller pill
    /// (a compact pill with `text-body-sm`: the season ledger, Paused,
    /// Find people, Calendar's Today).
    var label: KitFont?

    @Environment(\.isEnabled) private var isEnabled
    @Environment(\.dynamicTypeSize) private var typeSize
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @Environment(\.redactionReasons) private var redaction

    func makeBody(configuration: Configuration) -> some View {
        let traits = UITraitCollection(preferredContentSizeCategory: UIContentSizeCategory(typeSize))
        let minHeight = UIFontMetrics(forTextStyle: size.textStyle.uiKit)
            .scaledValue(for: size.height, compatibleWith: traits)
        let reach = max(0, (44 - minHeight) / 2)
        // On a placeholder answer it's a flat ghost (the web's `FLAT`): the
        // label sizes the box unseen, on white/5 with no border.
        let ghost = redaction.contains(.placeholder)
        let fillOpacity: Double = ghost ? 0.05 : configuration.isPressed ? 0.14 : (active ? 0.11 : 0.05)
        configuration.label
            .kitFont(label ?? size.font, weight: .medium)
            .lineLimit(1)
            .foregroundStyle(.white.opacity(active ? 1 : 0.85))
            .opacity(ghost ? 0 : 1)
            .padding(.leading, leadingIcon ? size.iconPadding : size.padding)
            .padding(.trailing, size.padding)
            .frame(
                minWidth: max(minHeight, minWidth ?? 0),
                maxWidth: fullWidth ? .infinity : nil,
                minHeight: minHeight,
                maxHeight: fullWidth ? .infinity : nil
            )
            .background(.white.opacity(fillOpacity), in: .capsule)
            .overlay(Capsule().strokeBorder(.white.opacity(ghost ? 0 : active ? 0.30 : 0.18), lineWidth: 1))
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
        fullWidth: Bool = false,
        label: KitFont? = nil
    ) -> BorderedCapsule {
        BorderedCapsule(size: size, leadingIcon: leadingIcon, active: active, minWidth: minWidth, fullWidth: fullWidth, label: label)
    }
}
