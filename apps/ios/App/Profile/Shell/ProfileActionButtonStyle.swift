import SwiftUI

/// Web `EditProfileLink` & `FollowButton` sizes (`sidebar`: 42 pt `rounded-10`,
/// `compact`: 32 pt capsule with 44 pt hit target, `circle`: Circle row pills).
struct ProfileActionButtonStyle: ButtonStyle {
    enum Size { case sidebar, compact, circle }

    let size: Size
    let filled: Bool
    let isEdit: Bool

    @Environment(\.isEnabled) private var isEnabled
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @Environment(\.dynamicTypeSize) private var typeSize
    @Environment(\.pose) private var pose

    func makeBody(configuration: Configuration) -> some View {
        let baseHeight: CGFloat = switch size {
        case .sidebar: 42
        case .compact: 32
        case .circle: pose == .wide ? (filled ? 40 : 36) : 32
        }
        let traits = UITraitCollection(preferredContentSizeCategory: UIContentSizeCategory(typeSize))
        let height = UIFontMetrics(forTextStyle: .subheadline).scaledValue(for: baseHeight, compatibleWith: traits)
        let reach = max(0, (44 - height) / 2)
        let fontSize: CGFloat = size == .sidebar || (size == .circle && pose == .wide && filled) ? 14 : 13
        let fontWeight: Font.Weight = size == .sidebar ? .medium : .semibold
        let leadingPad: CGFloat = switch size {
        case .sidebar: 18
        case .compact: isEdit ? 10 : 12
        case .circle: pose == .wide ? (filled ? 16 : 12) : 10
        }
        let trailingPad: CGFloat = switch size {
        case .sidebar: 18
        case .compact: isEdit ? 12 : 14
        case .circle: pose == .wide ? (filled ? 18 : 14) : 12
        }
        let borderOpacity: Double = configuration.isPressed ? 0.5 : (size == .compact && isEdit ? 0.2 : 0.25)
        let cornerRadius: CGFloat = size == .sidebar ? 10 : height / 2

        configuration.label
            .font(Font.custom(KitFont.Face.inter.name, size: fontSize, relativeTo: .subheadline).weight(fontWeight))
            .lineLimit(1)
            .foregroundStyle(filled ? Color(.ink) : .white)
            .padding(.leading, leadingPad)
            .padding(.trailing, trailingPad)
            .frame(maxWidth: size == .sidebar ? .infinity : nil, minHeight: height)
            .background {
                if filled {
                    RoundedRectangle(cornerRadius: cornerRadius)
                        .fill(.white.opacity(configuration.isPressed ? 0.88 : 1))
                }
            }
            .overlay {
                if !filled {
                    RoundedRectangle(cornerRadius: cornerRadius)
                        .strokeBorder(.white.opacity(borderOpacity), lineWidth: 2)
                }
            }
            .padding(.vertical, reach)
            .contentShape(.rect)
            .padding(.vertical, -reach)
            .opacity(isEnabled ? 1 : 0.5)
            .scaleEffect(configuration.isPressed && !reduceMotion ? 0.96 : 1)
            .animation(.snappy(duration: 0.15), value: configuration.isPressed)
    }
}
