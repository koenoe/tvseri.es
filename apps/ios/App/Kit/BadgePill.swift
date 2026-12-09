import SwiftUI

/// Web `Badge` (`count`, `relation`, `code`) for shared reuse across Profile
/// Identity, Overview lanes, Library tiles, History rows, Calendar tickets, and Circle rows.
struct BadgePill: View {
    enum Variant {
        case count
        case relation
        case code(minWidth: CGFloat = 56, height: CGFloat = 24)
    }

    let text: String
    let variant: Variant

    var body: some View {
        switch variant {
        case .count:
            Text(text)
                .kitFont(.caption, weight: .medium)
                .monospacedDigit()
                .foregroundStyle(.white)
                .lineLimit(1)
                .fixedSize(horizontal: true, vertical: false)
                .padding(.horizontal, 7)
                .frame(minWidth: 22)
                .frame(height: 22)
                .background(.white.opacity(0.1), in: .capsule)
        case .relation:
            Text(text)
                .font(Font.custom(KitFont.Face.inter.name, size: 11, relativeTo: .caption2).weight(.semibold))
                .foregroundStyle(.white.opacity(0.85))
                .lineLimit(1)
                .fixedSize(horizontal: true, vertical: false)
                .padding(.horizontal, Spacing.s8)
                .frame(height: 22)
                .background(.white.opacity(0.1), in: .rect(cornerRadius: 6))
        case let .code(minWidth, height):
            Text(text)
                .font(Font.custom(KitFont.Face.inter.name, size: height <= 20 ? 11 : 12, relativeTo: .caption).weight(.medium))
                .monospacedDigit()
                .foregroundStyle(.white)
                .lineLimit(1)
                .fixedSize(horizontal: true, vertical: false)
                .padding(.horizontal, height <= 20 ? 5 : Spacing.s6)
                .frame(minWidth: minWidth)
                .frame(height: height)
                .background(.white.opacity(0.1), in: .rect(cornerRadius: 6))
        }
    }
}
