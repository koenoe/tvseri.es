import SwiftUI

/// Web `SectionHead` (`blocks/SectionHead.tsx`): `HStack` with optional leading
/// `ProfileDot`, title (`title2` main or `title3` side), optional count badge,
/// `2 pt` horizontal `white/8` rule, and optional trailing control.
struct ProfileSectionHead<Trailing: View>: View {
    enum Size {
        case main
        case side

        var font: KitFont {
            switch self {
            case .main: .title2
            case .side: .title3
            }
        }
    }

    let title: String
    var size: Size = .main
    var dotColor: Color? = nil
    var dotHollow = false
    var dotGlow = false
    var count: Int? = nil
    @ViewBuilder let trailing: () -> Trailing

    init(
        title: String,
        size: Size = .main,
        dotColor: Color? = nil,
        dotHollow: Bool = false,
        dotGlow: Bool = false,
        count: Int? = nil,
        @ViewBuilder trailing: @escaping () -> Trailing
    ) {
        self.title = title
        self.size = size
        self.dotColor = dotColor
        self.dotHollow = dotHollow
        self.dotGlow = dotGlow
        self.count = count
        self.trailing = trailing
    }

    var body: some View {
        HStack(alignment: .center, spacing: 14) {
            HStack(alignment: .center, spacing: 10) {
                if let dotColor {
                    ProfileDot(color: dotColor, hollow: dotHollow, glow: dotGlow)
                }

                Text(title)
                    .kitFont(size.font)
                    .foregroundStyle(.white)
                    .lineLimit(1)
                    .accessibilityAddTraits(.isHeader)

                if let count, count > 0 {
                    BadgePill(text: count.formatted(), variant: .count)
                }
            }
            .layoutPriority(1)

            RoundedRectangle(cornerRadius: 2)
                .fill(.white.opacity(0.08))
                .frame(minWidth: 0, maxWidth: .infinity)
                .frame(height: 2)
                .padding(.leading, -Spacing.s8)
                .accessibilityHidden(true)

            trailing()
                .layoutPriority(1)
        }
    }
}

extension ProfileSectionHead where Trailing == EmptyView {
    init(
        title: String,
        size: Size = .main,
        dotColor: Color? = nil,
        dotHollow: Bool = false,
        dotGlow: Bool = false,
        count: Int? = nil
    ) {
        self.init(
            title: title,
            size: size,
            dotColor: dotColor,
            dotHollow: dotHollow,
            dotGlow: dotGlow,
            count: count,
            trailing: { EmptyView() }
        )
    }
}
