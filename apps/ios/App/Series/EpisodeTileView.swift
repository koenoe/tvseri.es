import Core
import SwiftUI

/// An episode tile of the wall: the still, the code and title, then its date
/// and length. An upcoming tile dims its still and says when in pink
/// ("Fri · in 7 days"), with no mark. Titles reserve two lines so tiles in
/// a row are the same height.
struct EpisodeTileView: View {
    let episode: EpisodeTile

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            Picture(episode.still, .still)
                .opacity(upcoming ? 0.5 : 1)
                .clipShape(UnevenRoundedRectangle(topLeadingRadius: 12, topTrailingRadius: 12))
            VStack(alignment: .leading, spacing: Spacing.s6) {
                if upcoming {
                    MetaItem(text: RelativeDate.countdown(airDate: episode.airDate, now: .now), glyph: .calendar13, color: .pinkLight)
                        .fontWeight(.semibold)
                }
                EpisodeTitle(code: episode.shortCode, title: episode.title)
                    .lineLimit(2, reservesSpace: true)
                if !upcoming {
                    EpisodeMeta(date: episode.airDateText, runtime: episode.runtime)
                }
            }
            .padding(Spacing.s16)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(.white.opacity(0.05), in: .rect(cornerRadius: 12))
        .accessibilityElement(children: .combine)
    }

    private var upcoming: Bool {
        episode.mark == .unaired
    }
}

/// "E02  Blind Rooster": the code quiet, the title in the tile face.
struct EpisodeTitle: View {
    let code: String
    let title: String

    var body: some View {
        let code = Text(code).foregroundStyle(.white.opacity(0.6)).fontWeight(.regular)
        let title = Text(title).foregroundStyle(.white)
        Text("\(code)  \(title)")
            .kitFont(.tileTitle)
            .multilineTextAlignment(.leading)
    }
}

/// An episode's air date and length, each with its symbol.
struct EpisodeMeta: View {
    let date: String
    let runtime: String

    var body: some View {
        HStack(spacing: Spacing.s16) {
            if !date.isEmpty { MetaItem(text: date, glyph: .calendar13) }
            if !runtime.isEmpty { MetaItem(text: runtime, glyph: .clock13) }
        }
    }
}
