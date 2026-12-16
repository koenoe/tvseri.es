import Core
import SwiftUI

/// A language's title wall (the web's `TitleWall`): its heading, then eight
/// cards two across (12 apart) closed and held tall, four across (16 apart)
/// open wide, each in the script the hero's switch has pressed.
struct TitleWall: View {
    let cards: [Landing.TitleCard]
    let script: Landing.Scripts.Key?
    let source: String

    @Environment(\.pose) private var pose
    @Environment(AppModel.self) private var model: AppModel?

    var body: some View {
        let wide = pose == .wide
        // Read once here, not per card (`PosterRow`).
        let watched = model?.homeViewer.watchedIds ?? []
        let columns = wide ? 4 : 2
        let gap: CGFloat = wide ? 16 : 12
        // Equal columns, as the web's `grid-cols-2`/`grid-cols-4`, each row
        // as tall as its tallest card. A `Grid` sized each column by its
        // cards' words, so the ghost's columns and the answer's differed.
        VStack(alignment: .leading, spacing: gap) {
            ForEach(Array(stride(from: 0, to: cards.count, by: columns)), id: \.self) { start in
                EqualColumns(spacing: gap) {
                    ForEach(start..<start + columns, id: \.self) { index in
                        if cards.indices.contains(index) {
                            TitleCardView(card: cards[index], script: script, source: source, watched: watched.contains(cards[index].id))
                        } else {
                            Color.clear
                        }
                    }
                }
            }
        }
    }

    /// A title's typesetting language, English where the answer names none;
    /// the landing hero sets its name the same way.
    static func language(_ code: String) -> Locale.Language {
        Locale.Language(identifier: code.isEmpty ? "en" : code)
    }
}

/// A card: the card surface under a 4 pt rule in its colour, the title in
/// the pressed script (title2, two lines), the other line in meta white/60,
/// and at its foot year and kind (kind open wide only). 132 tall at least
/// (192 open wide).
private struct TitleCardView: View {
    let card: Landing.TitleCard
    let script: Landing.Scripts.Key?
    let source: String
    let watched: Bool

    @Environment(\.pose) private var pose

    var body: some View {
        let wide = pose == .wide
        let lines = card.lines(script)
        let meta = card.meta.filter { !$0.text.text(wide: wide).isEmpty }
        let route = SeriesRoute(id: card.id, source: source)
        NavigationLink(value: route) {
            VStack(alignment: .leading, spacing: 0) {
                VStack(alignment: .leading, spacing: wide ? Spacing.s8 : Spacing.s4) {
                    Text(verbatim: lines.title)
                        .kitFont(.title2, evenLines: true)
                        .foregroundStyle(.white)
                        .lineLimit(2)
                        .multilineTextAlignment(.leading)
                        .typesettingLanguage(TitleWall.language(lines.lang))
                    if !lines.other.isEmpty {
                        Text(verbatim: lines.other)
                            .kitFont(.meta, evenLines: true)
                            .foregroundStyle(.white.opacity(0.6))
                            .lineLimit(1)
                            .typesettingLanguage(TitleWall.language(lines.otherLang))
                    }
                }
                // Its own two lines first; the spacer under it gives way.
                .fixedSize(horizontal: false, vertical: true)
                .id(script)
                .transition(.opacity)
                Spacer(minLength: wide ? Spacing.s16 : Spacing.s12)
                if !meta.isEmpty {
                    MetaRow(items: meta.map { MetaItem(text: $0.text.text(wide: wide), glyph: $0.icon.glyph) })
                }
            }
            .animation(.easeOut(duration: 0.2), value: script)
            .padding(.horizontal, wide ? Spacing.s24 : Spacing.s16)
            .padding(.top, wide ? 28 : Spacing.s20)
            .padding(.bottom, wide ? Spacing.s20 : 14)
            .frame(maxWidth: .infinity, minHeight: wide ? 192 : 132, maxHeight: .infinity, alignment: .topLeading)
            .overlay(alignment: .top) {
                Color(ink: card.colour).frame(height: 4)
            }
            .overlay(alignment: .topTrailing) {
                if watched { WatchedBadge(compact: true).padding(Spacing.s16) }
            }
            .clipShape(.rect(cornerRadius: 16))
            .cardSurface()
            .contentShape(.rect(cornerRadius: 16))
        }
        .buttonStyle(TileButton())
        .seriesZoomSource(route)
        .accessibilityLabel(Text(verbatim: lines.title))
        .accessibilityValue(Text(verbatim: ([lines.other] + meta.map { $0.text.text(wide: wide) }).filter { !$0.isEmpty }.joined(separator: ", ")))
    }
}
