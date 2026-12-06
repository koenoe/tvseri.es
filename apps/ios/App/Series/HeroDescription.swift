import SwiftUI

/// The description (the web's `ReadMoreText` in the hero). Closed and held
/// tall: three lines, five at the accessibility text sizes (`synopsis`,
/// 16/22), Read more under them. Open wide: one line (`synopsis` at 16/28)
/// with Read more beside it, 12 apart in a 32 pt row (Show · open wide). One
/// layout either way, so a pose change keeps the view. Read more
/// shows only when the words don't fit; the hidden full text that tells is
/// measured at the shown text's width.
struct HeroDescription: View {
    let text: String
    let onReadMore: () -> Void

    @Environment(\.pose) private var pose
    @Environment(\.dynamicTypeSize) private var typeSize
    @State private var fullHeight: CGFloat = 0
    @State private var shownHeight: CGFloat = 0

    var body: some View {
        let wide = pose == .wide
        let layout = wide
            ? AnyLayout(HStackLayout(alignment: .center, spacing: Spacing.s12))
            : AnyLayout(VStackLayout(alignment: .leading, spacing: 0))
        layout {
            words(lines: wide ? 1 : typeSize.isAccessibilitySize ? 5 : 3)
                .frame(maxWidth: wide ? .infinity : nil, alignment: .leading)
            readMore
        }
        .frame(minHeight: wide ? 32 : nil, alignment: .leading)
    }

    private func words(lines: Int) -> some View {
        Text(text)
            .kitFont(.synopsis)
            .foregroundStyle(.white.opacity(0.8))
            .lineLimit(lines)
            .onGeometryChange(for: CGFloat.self) { $0.size.height } action: { shownHeight = $0 }
            .background(alignment: .topLeading) {
                // The whole text, unseen, at the same width: taller means cut.
                Text(text)
                    .kitFont(.synopsis)
                    .fixedSize(horizontal: false, vertical: true)
                    .hidden()
                    .onGeometryChange(for: CGFloat.self) { $0.size.height } action: { fullHeight = $0 }
                    .accessibilityHidden(true)
            }
    }

    @ViewBuilder private var readMore: some View {
        if fullHeight > shownHeight + 1 {
            Button(action: onReadMore) {
                // The board's k-link: 14/20 at 500, white/80, a 32 pt row.
                Text(.readMore)
                    .kitFont(.bodySm, weight: .medium)
                    .foregroundStyle(.white.opacity(0.8))
                    .frame(minHeight: 32)
                    .contentShape(.rect)
            }
            .buttonStyle(.plain)
            .fixedSize()
        }
    }
}
