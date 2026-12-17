import SwiftUI

/// Web `Badge` (`count`, `relation`, `code`) for shared reuse across Profile
/// Identity, Overview lanes, Library tiles, History rows, Calendar tickets, and Circle rows.
struct BadgePill: View {
    enum Variant {
        case count
        case relation
        case code(minWidth: CGFloat = 56, height: CGFloat = 24)
        /// A group's fact beside its title ("Needs Plex Pass"): 24 tall,
        /// 10 in, white/8, caption 500 in white/85 (the passes' `.fact`)
        case fact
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
            // `text-overline tracking-normal`: the overline's size, not its caps.
            Text(text)
                .kitFont(.overline, tracking: 0)
                .foregroundStyle(.white.opacity(0.85))
                .lineLimit(1)
                .fixedSize(horizontal: true, vertical: false)
                .padding(.horizontal, Spacing.s8)
                .frame(height: 22)
                .background(.white.opacity(0.1), in: .rect(cornerRadius: 6))
        case .fact:
            Text(text)
                .kitFont(.caption, weight: .medium)
                .foregroundStyle(.white.opacity(0.85))
                .lineLimit(1)
                .fixedSize(horizontal: true, vertical: false)
                .padding(.horizontal, 10)
                .frame(minHeight: 24)
                .background(.white.opacity(0.08), in: .capsule)
        case let .code(minWidth, height):
            // `CodeBadge`: caption 500 at every size but the poster tile's
            // (`tile`: no min width, `text-[11px] font-semibold`, 5 in).
            let tile = minWidth == 0 && height <= 20
            Text(text)
                .kitFont(.caption, weight: tile ? .semibold : .medium, size: tile ? 11 : nil, lineHeight: min(height, 20))
                .monospacedDigit()
                .foregroundStyle(.white)
                .lineLimit(1)
                .fixedSize(horizontal: true, vertical: false)
                .padding(.horizontal, tile ? 5 : Spacing.s6)
                .frame(minWidth: minWidth)
                .frame(height: height)
                .background(.white.opacity(0.1), in: .rect(cornerRadius: 6))
        }
    }
}
