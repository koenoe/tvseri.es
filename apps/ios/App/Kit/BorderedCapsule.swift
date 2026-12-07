import SwiftUI

/// The bordered capsule inside content (the boards' `k-btn k-borderedbtn`,
/// Guide · Buttons): white/8 with a 1 pt white/16 hairline, a 14 pt 500
/// label with its 16 pt icon 8 before it; lg 44, md 40, sm 36 tall, the
/// boards' side padding (tighter on the icon's side). Pressed white/14 at
/// 0.96; disabled at 30%. The system's `.bordered` fills far heavier than
/// white/8, so the boards' look needs its own style (owner, 7 Dec).
struct BorderedCapsule: ButtonStyle {
    enum Size {
        case lg, md, sm
        /// 32 with a `caption` label (Guide · Buttons xs, the EyePill's
        /// size): the watched group's Show / Hide.
        case xs
    }

    var size: Size = .sm
    /// The label leads with an icon: its side sits 2 tighter.
    var leadingIcon = true

    @Environment(\.isEnabled) private var isEnabled
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @ScaledMetric(relativeTo: .subheadline) private var scale: CGFloat = 1

    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .kitFont(size == .xs ? .caption : .bodySm, weight: .medium)
            .lineLimit(1)
            .foregroundStyle(.white)
            .padding(.leading, leadingIcon ? iconPadding : padding)
            .padding(.trailing, padding)
            .frame(minWidth: height * scale, minHeight: height * scale)
            .background(.white.opacity(configuration.isPressed ? 0.14 : 0.08), in: .capsule)
            .overlay(Capsule().strokeBorder(.white.opacity(0.16), lineWidth: 1))
            .contentShape(.capsule)
            .opacity(isEnabled ? 1 : 0.3)
            .scaleEffect(configuration.isPressed && !reduceMotion ? 0.96 : 1)
            .animation(.snappy(duration: 0.15), value: configuration.isPressed)
    }

    private var height: CGFloat {
        switch size {
        case .lg: 44
        case .md: 40
        case .sm: 36
        case .xs: 32
        }
    }

    /// `k-lg` 20, `k-md` 16, `k-sm` 14 (off the scale, the boards' own).
    private var padding: CGFloat {
        switch size {
        case .lg: Spacing.s20
        case .md: Spacing.s16
        case .sm, .xs: 14
        }
    }

    /// `k-has-icon`: lg 16, md 14, sm 12.
    private var iconPadding: CGFloat {
        switch size {
        case .lg: Spacing.s16
        case .md: 14
        case .sm: Spacing.s12
        case .xs: 10
        }
    }
}

extension ButtonStyle where Self == BorderedCapsule {
    static func borderedCapsule(_ size: BorderedCapsule.Size = .sm, leadingIcon: Bool = true) -> BorderedCapsule {
        BorderedCapsule(size: size, leadingIcon: leadingIcon)
    }
}
