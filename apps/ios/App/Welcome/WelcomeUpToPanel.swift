import Core
import SwiftUI

/// Inline "I'm up to…" episode picker inside `WelcomeSeriesCard`: season tabs
/// + aired episode chips, every mark undated ("You can add dates later").
struct WelcomeUpToPanel: View {
    let welcome: Welcome
    let history: SeriesHistory?
    let failed: Bool
    let groundColor: Color
    @Binding var selectedSeason: Int
    let onRetry: () async -> Void
    let onPick: (Episode.Ref) -> Void

    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    var body: some View {
        let shape = RoundedRectangle(cornerRadius: 16)
        let chipGround = groundColor.mix(with: .black, by: 0.3, in: .device)

        let bodyContent = VStack(alignment: .leading, spacing: Spacing.s16) {
            VStack(alignment: .leading, spacing: Spacing.s4) {
                Text(verbatim: welcome.watching.upTo.title)
                    .kitFont(.title3)
                    .foregroundStyle(.white)
                Text(verbatim: welcome.watching.upTo.body)
                    .kitFont(.meta)
                    .foregroundStyle(.white.opacity(0.65))
                    .fixedSize(horizontal: false, vertical: true)
            }

            if let history {
                let seasons = history.regularSeasons.filter { season in
                    season.episodes.contains(where: \.isAired)
                }
                let active = seasons.first { $0.seasonNumber == selectedSeason } ?? seasons.first

                if seasons.count > 1 {
                    UpToSeasonSelector(
                        seasons: seasons,
                        activeNumber: active?.seasonNumber ?? 1,
                        onSelect: { selectedSeason = $0 }
                    )
                }

                if let active {
                    let columns = [GridItem(.adaptive(minimum: 58), spacing: Spacing.s8)]
                    let grid = LazyVGrid(columns: columns, spacing: Spacing.s12) {
                        ForEach(active.episodes) { episode in
                            let ref = Episode.Ref(seasonNumber: active.seasonNumber, episodeNumber: episode.episodeNumber)
                            let baseState = MarkChip.State.from(episode, isNextUp: false)
                            Button {
                                onPick(ref)
                            } label: {
                                MarkChip(
                                    label: MarkChip.episodeLabel(episode.episodeNumber),
                                    state: baseState == .next ? .open : baseState,
                                    overlay: nil,
                                    groundColor: chipGround
                                )
                            }
                            .buttonStyle(.plain)
                            .disabled(!episode.isAired)
                            .accessibilityLabel(Text(verbatim: "Up to \(episode.code) \(episode.title)"))
                        }
                    }
                    .id(active.seasonNumber)
                    .transition(.opacity)
                    .animation(reduceMotion ? nil : .easeOut(duration: 0.18), value: active.seasonNumber)

                    ViewThatFits(in: .vertical) {
                        grid
                        ScrollView {
                            grid
                        }
                        .scrollIndicators(.hidden)
                    }
                    .frame(maxHeight: 180)

                    if let firstUnaired = active.episodes.first(where: { !$0.isAired }) {
                        let when = firstUnaired.airDateText.isEmpty
                            ? "isn’t out yet"
                            : "is out \(firstUnaired.airDateText)"
                        Text(verbatim: "E\(firstUnaired.episodeNumber) \(when); the episodes after it aren’t either.")
                            .kitFont(.caption)
                            .foregroundStyle(Color.pinkLight)
                            .fixedSize(horizontal: false, vertical: true)
                    }
                }
            } else if failed {
                RetryLine(message: "Episodes didn’t load right now.") {
                    await onRetry()
                }
            } else {
                ProgressView()
                    .tint(.white)
                    .frame(maxWidth: .infinity)
                    .padding(.vertical, Spacing.s16)
            }

            Text(verbatim: welcome.watching.datesLater)
                .kitFont(.caption)
                .foregroundStyle(.white.opacity(0.6))
        }
        .frame(maxWidth: .infinity, alignment: .leading)

        bodyContent
            .padding(Spacing.s16)
            .background(.white.opacity(0.08), in: shape)
            .overlay {
                shape.strokeBorder(.white.opacity(0.1), lineWidth: 1)
            }
    }
}
