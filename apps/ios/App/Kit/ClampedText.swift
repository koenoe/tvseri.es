import SwiftUI

/// Prose cut to a few lines with "… more" (the web's `ClampedText` with
/// Read more): the series synopsis and a person's biography. Its paragraphs
/// run on as one, as the web's paragraph collapses its breaks, so the
/// preview is text, never a blank line; the whole text behind "more" keeps
/// them (`SynopsisParagraphs`). When the words don't fit, the last line
/// fades out under "… more" (the App Store's pattern; the web's Read more
/// row under the clamp left a loose band, owner 11 Dec), which VoiceOver
/// and Voice Control reach as Read more. Whether the clamp cuts is read
/// from the clamped and the whole text's heights at the same width, never
/// fed back into layout.
struct ClampedText: View {
    let text: String
    let font: KitFont
    /// The text's and the ellipsis's white.
    let opacity: Double
    let lines: Int
    /// The block keeps its lines' room whatever the text: the series hero
    /// hangs from its foot, so a shorter block would move everything above
    /// it as the answer lands. Off, the block hugs its text.
    let holdsRoom: Bool
    /// The text's and "more"'s names in the layout tests' frames.
    let textFrame: String
    let moreFrame: String
    let onReadMore: () -> Void

    @Environment(\.redactionReasons) private var redaction
    @State private var clampedHeight: CGFloat = 0
    @State private var fullHeight: CGFloat = 0

    init(
        text: String,
        font: KitFont,
        opacity: Double,
        lines: Int,
        holdsRoom: Bool = false,
        textFrame: String,
        moreFrame: String,
        onReadMore: @escaping () -> Void
    ) {
        self.text = text.paragraphs.joined(separator: " ")
        self.font = font
        self.opacity = opacity
        self.lines = lines
        self.holdsRoom = holdsRoom
        self.textFrame = textFrame
        self.moreFrame = moreFrame
        self.onReadMore = onReadMore
    }

    /// The cut words fade over this much before "… more".
    private static let fade: CGFloat = Spacing.s32

    var body: some View {
        // The loading ghost has no "more": the placeholder's words aren't the text.
        let truncated = redaction.isEmpty && fullHeight > clampedHeight + 1
        ZStack(alignment: .topLeading) {
            if holdsRoom {
                // The clamp's room: as many lines as it keeps, whatever the text.
                Text(Array(repeating: "M", count: lines).joined(separator: "\n"))
                    .kitFont(font)
                    .hidden()
                    .accessibilityHidden(true)
            }
            Text(text)
                .kitFont(font)
                .foregroundStyle(.white.opacity(opacity))
                .lineLimit(lines)
                .recordsSnapshotFrame(textFrame)
                .onGeometryChange(for: CGFloat.self) { $0.size.height } action: { clampedHeight = $0 }
                .background(alignment: .topLeading) {
                    Text(text)
                        .kitFont(font)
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
        }
    }

    /// "… more" on the last line: the ellipsis in the text's colour, "more"
    /// white and semibold.
    private var moreLabel: some View {
        HStack(alignment: .firstTextBaseline, spacing: 0) {
            Text(verbatim: "… ")
                .kitFont(font)
                .foregroundStyle(.white.opacity(opacity))
            Text(.readMoreInline)
                .kitFont(font, weight: .semibold)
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
    /// lines above, the gap below and the page margin. VoiceOver and Voice
    /// Control reach it as "Read more", which holds the visible "more".
    private var moreButton: some View {
        Button(action: onReadMore) {
            moreLabel
                .padding(Spacing.s12)
                .contentShape(.rect)
                .padding(-Spacing.s12)
        }
        .buttonStyle(.plain)
        .recordsSnapshotFrame(moreFrame)
        .accessibilityLabel(Text(.readMore))
    }
}

extension String {
    /// TMDB's prose as paragraphs (the web's `paragraphs`): blank lines and
    /// single breaks both start one.
    var paragraphs: [String] {
        split(whereSeparator: \.isNewline)
            .map { $0.trimmingCharacters(in: .whitespaces) }
            .filter { !$0.isEmpty }
    }
}
