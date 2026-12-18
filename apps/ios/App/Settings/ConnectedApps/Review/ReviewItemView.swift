import Core
import SwiftUI

/// One entry: its title over why it's here, and Skip. A press opens its fix
/// under it; one the sync is nearly sure of has its own check instead.
struct ReviewItemView: View {
    let item: ConnectionReview.Item
    let review: ConnectionReview
    let writer: ConnectionReviewWriter
    @Binding var picked: String?

    @Environment(\.pose) private var pose

    var body: some View {
        let open = picked == item.id
        VStack(alignment: .leading, spacing: 0) {
            HStack(spacing: 0) {
                switch item.ask {
                case let .mark(markLabel, skipLabel, toast, pick):
                    words
                    Button { writer.fix(item, pick: pick, label: toast) } label: {
                        if pose == .closed {
                            GlyphIcon(glyph: .check16, size: 16)
                                .padding(.leading, Spacing.s2)
                        } else {
                            PassCapsuleLabel(words: review.words.markWatched, glyph: .check16)
                        }
                    }
                    .buttonStyle(PassCapsule(fill: .tonal))
                    .accessibilityLabel(Text(verbatim: markLabel))
                    skip(skipLabel)
                case .unknown:
                    words
                    skip()
                case .series, .episode, .search:
                    Button { picked = open ? nil : item.id } label: {
                        HStack(spacing: Spacing.s8) {
                            words
                            if case .search = item.ask, !open {
                                GlyphIcon(glyph: .search16, size: 16).foregroundStyle(.white.opacity(0.8))
                            } else {
                                PassFoldChevron(open: open)
                            }
                        }
                        .contentShape(.rect)
                    }
                    .buttonStyle(.plain)
                    .accessibilityValue(Text(verbatim: open ? "Expanded" : "Collapsed"))
                    .accessibilityHint(Text(verbatim: hint))
                    skip()
                }
            }
            .frame(minHeight: 52)
            if open {
                fix
                    .padding(.bottom, Spacing.s12)
                    .transition(.opacity)
            }
        }
    }

    private var hint: String {
        switch item.ask {
        case let .series(prompt, _), let .episode(prompt, _, _): prompt
        default: review.words.searchManually
        }
    }

    /// Its title, then why, with how many entries it stands for past one
    private var words: some View {
        VStack(alignment: .leading, spacing: 0) {
            Text(verbatim: item.title)
                .kitFont(.bodySm, weight: .medium, size: 15, lineHeight: 20)
                .foregroundStyle(.white)
                .lineLimit(1)
            Text(verbatim: item.entries.count > 1 ? "\(review.itemCount(item)) · \(item.why)" : item.why)
                .kitFont(.meta, lineHeight: 18)
                .foregroundStyle(.white.opacity(0.8))
                .lineLimit(2)
                .fixedSize(horizontal: false, vertical: true)
        }
        .padding(.vertical, Spacing.s4)
        .frame(maxWidth: .infinity, alignment: .leading)
        .accessibilityElement(children: .combine)
    }

    private func skip(_ spoken: String? = nil) -> some View {
        ReviewSkip(label: review.words.skip, spoken: spoken ?? "\(review.words.skip): \(item.title)") { writer.skip(item) }
    }

    @ViewBuilder
    private var fix: some View {
        switch item.ask {
        case let .series(_, candidates):
            FlowLayout {
                ForEach(candidates) { candidate in
                    Button { writer.fix(item, pick: .series(id: candidate.id), label: candidate.toast) } label: {
                        Text(verbatim: candidate.label)
                    }
                    .buttonStyle(FilledCapsule(wide: true))
                }
            }
        case let .episode(prompt, seriesId, episodes):
            VStack(alignment: .leading, spacing: Spacing.s8) {
                Text(verbatim: prompt)
                    .kitFont(.meta)
                    .foregroundStyle(.white.opacity(0.8))
                    .fixedSize(horizontal: false, vertical: true)
                FlowLayout {
                    ForEach(episodes) { episode in
                        Button {
                            writer.fix(item, pick: .episode(seriesId: seriesId, season: episode.seasonNumber, episode: episode.episodeNumber), label: episode.toast)
                        } label: { Text(verbatim: episode.label) }
                            .buttonStyle(FilledCapsule(wide: true))
                    }
                }
            }
        case .search:
            ReviewSeriesSearch(query: item.query, words: review.words.search) { series in
                writer.fix(item, pick: .series(id: series.id), label: nil)
            }
        case .mark, .unknown:
            EmptyView()
        }
    }
}

/// Skip and Skip all: quiet words with the whole row's height to press
struct ReviewSkip: View {
    let label: String
    let spoken: String
    let action: () -> Void

    var body: some View {
        Button(action: action) {
            Text(verbatim: label)
                .kitFont(.meta, weight: .medium)
                .foregroundStyle(.white.opacity(0.85))
                .frame(minWidth: 44, minHeight: 44, alignment: .trailing)
                .padding(.leading, Spacing.s12)
                .contentShape(.rect)
        }
        .buttonStyle(.plain)
        .fixedSize()
        .accessibilityLabel(Text(verbatim: spoken))
    }
}
