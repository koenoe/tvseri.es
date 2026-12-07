import SwiftUI

/// The description (the web's `ReadMoreText` in the hero): three lines in
/// every pose, five at the accessibility text sizes (`synopsis`, 16/22 on
/// phones and 16/28 open wide), with Read more under them when the words
/// don't fit. The hidden full text that tells is measured at the shown text's
/// width.
struct HeroDescription: View {
    let text: String
    let onReadMore: () -> Void

    @Environment(\.dynamicTypeSize) private var typeSize
    @State private var fullHeight: CGFloat = 0
    @State private var shownHeight: CGFloat = 0

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            words(lines: typeSize.isAccessibilitySize ? 5 : 3)
            readMore
        }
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
                // The board's k-link: 14/20 at 500, white/80, a 32 pt row with a 44 pt target.
                Text(.readMore)
                    .kitFont(.bodySm, weight: .medium)
                    .foregroundStyle(.white.opacity(0.8))
                    .frame(minHeight: 32)
                    .padding(.vertical, 6)
                    .contentShape(.rect)
                    .padding(.vertical, -6)
            }
            .buttonStyle(.plain)
            .fixedSize()
        }
    }
}
