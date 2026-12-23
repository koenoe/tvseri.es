import SwiftUI

/// Web `EmptyState` + `IconDisc` (`blocks/EmptyState.tsx`): `minHeight: 88`,
/// `r12`, `.white.opacity(0.03)` card with `36 × 36` icon disc, `bodySm`
/// semibold title, optional `caption` subtitle, and responsive trailing action.
struct ProfileEmptyState<Action: View>: View {
    let glyph: Glyph
    let title: String
    var subtitle: String? = nil
    var minHeight: CGFloat = 88
    var cornerRadius: CGFloat = 12
    @ViewBuilder let action: () -> Action

    @Environment(\.kitWide) private var kitWide

    init(
        glyph: Glyph,
        title: String,
        subtitle: String? = nil,
        minHeight: CGFloat = 88,
        cornerRadius: CGFloat = 12,
        @ViewBuilder action: @escaping () -> Action
    ) {
        self.glyph = glyph
        self.title = title
        self.subtitle = subtitle
        self.minHeight = minHeight
        self.cornerRadius = cornerRadius
        self.action = action
    }

    var body: some View {
        let shape = RoundedRectangle(cornerRadius: cornerRadius)

        Group {
            if Action.self == EmptyView.self {
                HStack(alignment: .center, spacing: 14) {
                    iconDisc
                    copyStack
                    Spacer(minLength: 0)
                }
            } else if kitWide {
                HStack(alignment: .center, spacing: 14) {
                    iconDisc
                    copyStack
                    Spacer(minLength: Spacing.s8)
                    action()
                }
            } else {
                VStack(alignment: .leading, spacing: 10) {
                    HStack(alignment: .center, spacing: 14) {
                        iconDisc
                        copyStack
                        Spacer(minLength: 0)
                    }
                    action()
                        .padding(.leading, 50)
                }
            }
        }
        .frame(maxWidth: .infinity, minHeight: minHeight, alignment: .leading)
        .padding(.horizontal, Spacing.s16)
        .padding(.vertical, 14)
        .background(.white.opacity(0.03), in: shape)
    }

    private var iconDisc: some View {
        ZStack {
            Circle()
                .fill(.white.opacity(0.06))
                .overlay {
                    Circle().strokeBorder(.white.opacity(0.08), lineWidth: 1)
                }
            GlyphIcon(glyph: glyph, size: 16)
                .foregroundStyle(.white.opacity(0.8))
        }
        .frame(width: 36, height: 36)
        .accessibilityHidden(true)
    }

    private var copyStack: some View {
        VStack(alignment: .leading, spacing: Spacing.s4) {
            Text(title)
                .kitFont(.bodySm, weight: .semibold)
                .foregroundStyle(.white)
                .ghostKeepsItsSize()
            if let subtitle, !subtitle.isEmpty {
                Text(subtitle)
                    .kitFont(.caption)
                    .foregroundStyle(.white.opacity(0.6))
                    .ghostKeepsItsSize()
                    .fixedSize(horizontal: false, vertical: true)
            }
        }
    }
}

extension ProfileEmptyState where Action == EmptyView {
    init(
        glyph: Glyph,
        title: String,
        subtitle: String? = nil,
        minHeight: CGFloat = 88,
        cornerRadius: CGFloat = 12
    ) {
        self.init(
            glyph: glyph,
            title: title,
            subtitle: subtitle,
            minHeight: minHeight,
            cornerRadius: cornerRadius,
            action: { EmptyView() }
        )
    }
}
