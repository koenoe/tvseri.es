import SwiftUI

/// The description: three lines, five at the accessibility text sizes
/// (DESIGN.md, `synopsis`), with Read more only when the words don't fit.
struct HeroDescription: View {
    let text: String
    let onReadMore: () -> Void

    @Environment(\.dynamicTypeSize) private var typeSize
    @State private var fullHeight: CGFloat = 0
    @State private var shownHeight: CGFloat = 0

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            words
            readMore
        }
    }

    private var words: some View {
        Text(text)
            .kitFont(.synopsis)
            .foregroundStyle(.white.opacity(0.8))
            .lineLimit(typeSize.isAccessibilitySize ? 5 : 3)
            .onGeometryChange(for: CGFloat.self) { $0.size.height } action: { shownHeight = $0 }
            .background {
                // The whole text, unseen, to tell whether the lines cut it.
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
                // The web's text link: 14 / 20 at 500, white/80.
                Text(.readMore)
                    .kitFont(.bodySm, weight: .medium)
                    .foregroundStyle(.white.opacity(0.8))
                    .frame(minHeight: 44)
                    .contentShape(.rect)
            }
            .buttonStyle(.plain)
            .fixedSize()
        }
    }
}
