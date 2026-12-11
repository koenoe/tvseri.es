import SwiftUI

/// The description (the web's `ReadMoreText` in the hero): three lines in
/// every pose, five at the accessibility text sizes (`synopsis`, 14/22 at
/// white/85 on phones and 16/28 at white/80 open wide, the web's
/// `HERO_DESCRIPTION_TEXT`). When the words don't fit, its last line fades
/// out under "… more" (the App Store's pattern), which opens the whole
/// synopsis; VoiceOver gets it as the synopsis's Read more action. The web
/// puts Read more on a row of its own under the clamp; here that row left a
/// loose band above the rating (owner, 11 Dec).
///
/// The block is always the clamp's lines tall: the loading hero can't know
/// the synopsis's length, and the hero hangs from its foot, so a shorter
/// block would drop everything above it as the series lands. A short
/// synopsis leaves that room empty under it.
struct HeroDescription: View {
    let text: String
    let onReadMore: () -> Void

    @Environment(\.dynamicTypeSize) private var typeSize
    @Environment(\.kitWide) private var wide
    @Environment(\.redactionReasons) private var redaction
    /// The clamped text's height and the whole text's at the same width,
    /// compared only to say whether the clamp cuts the words; never fed
    /// back into layout.
    @State private var clampedHeight: CGFloat = 0
    @State private var fullHeight: CGFloat = 0

    /// The cut words fade over this much before "… more".
    private static let fade: CGFloat = Spacing.s24

    var body: some View {
        let lines = typeSize.isAccessibilitySize ? 5 : 3
        // The loading ghost has no "more": the placeholder's words aren't the synopsis.
        let truncated = redaction.isEmpty && fullHeight > clampedHeight + 1
        ZStack(alignment: .topLeading) {
            // The clamp's room: as many lines as it keeps, whatever the text.
            Text(Array(repeating: "M", count: lines).joined(separator: "\n"))
                .kitFont(.synopsis)
                .hidden()
                .accessibilityHidden(true)
            Text(text)
                .kitFont(.synopsis)
                .foregroundStyle(.white.opacity(wide ? 0.8 : 0.85))
                .lineLimit(lines)
                .recordsSnapshotFrame("hero-synopsis")
                .onGeometryChange(for: CGFloat.self) { $0.size.height } action: { clampedHeight = $0 }
                .background(alignment: .topLeading) {
                    Text(text)
                        .kitFont(.synopsis)
                        .fixedSize(horizontal: false, vertical: true)
                        .hidden()
                        .accessibilityHidden(true)
                        .onGeometryChange(for: CGFloat.self) { $0.size.height } action: { fullHeight = $0 }
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                .mask {
                    if truncated {
                        cutout
                    } else {
                        Rectangle()
                    }
                }
                .overlay(alignment: .bottomTrailing) {
                    if truncated {
                        moreButton
                    }
                }
                .accessibilityActions {
                    if truncated {
                        Button(action: onReadMore) { Text(.readMore) }
                    }
                }
        }
    }

    /// "… more" on the last line: the ellipsis in the synopsis's colour,
    /// "more" white and semibold.
    private var moreLabel: some View {
        HStack(alignment: .firstTextBaseline, spacing: 0) {
            Text(verbatim: "… ")
                .kitFont(.synopsis)
                .foregroundStyle(.white.opacity(wide ? 0.8 : 0.85))
            Text(.readMoreInline)
                .kitFont(.synopsis, weight: .semibold)
                .foregroundStyle(.white)
        }
        .fixedSize()
    }

    /// Everything but the last line's end, which fades out under the label.
    private var cutout: some View {
        Rectangle()
            .overlay(alignment: .bottomTrailing) {
                moreLabel
                    .hidden()
                    .padding(.leading, Self.fade)
                    .background {
                        HStack(spacing: 0) {
                            LinearGradient(colors: [.clear, .black], startPoint: .leading, endPoint: .trailing)
                                .frame(width: Self.fade)
                            Rectangle()
                        }
                    }
                    .blendMode(.destinationOut)
            }
            .compositingGroup()
    }

    /// A 44 pt target round the label at every text size, reaching into the
    /// lines above, the gap below and the page margin; VoiceOver uses the
    /// synopsis's action instead.
    private var moreButton: some View {
        Button(action: onReadMore) {
            moreLabel
                .padding(Spacing.s12)
                .contentShape(.rect)
                .padding(-Spacing.s12)
        }
        .buttonStyle(.plain)
        .recordsSnapshotFrame("hero-more")
        .accessibilityHidden(true)
    }
}
