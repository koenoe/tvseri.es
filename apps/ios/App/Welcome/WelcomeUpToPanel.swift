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

        VStack(alignment: .leading, spacing: Spacing.s16) {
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
                    seasonTabs(seasons, activeNumber: active?.seasonNumber ?? 1)
                }

                if let active {
                    let columns = [GridItem(.adaptive(minimum: 58), spacing: Spacing.s8)]
                    LazyVGrid(columns: columns, spacing: Spacing.s12) {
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
        .padding(Spacing.s16)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(.white.opacity(0.08), in: shape)
        .overlay {
            shape.strokeBorder(.white.opacity(0.1), lineWidth: 1)
        }
    }

    private func seasonTabs(_ seasons: [SeriesHistory.SeasonGroup], activeNumber: Int) -> some View {
        ScrollView(.horizontal) {
            HStack(spacing: Spacing.s4) {
                ForEach(seasons) { season in
                    let selected = season.seasonNumber == activeNumber
                    let dotColor: Color = if season.allAiredWatched {
                        .white
                    } else if season.watchedCount > 0 {
                        .white.opacity(0.6)
                    } else {
                        .white.opacity(0.25)
                    }
                    Button {
                        withAnimation(reduceMotion ? nil : .snappy(duration: 0.2)) {
                            selectedSeason = season.seasonNumber
                        }
                    } label: {
                        HStack(spacing: 6) {
                            Circle()
                                .fill(dotColor)
                                .frame(width: 6, height: 6)
                            Text(verbatim: "Season \(season.seasonNumber)")
                                .kitFont(.bodySm, weight: .medium)
                                .foregroundStyle(selected ? .white : .white.opacity(0.6))
                        }
                        .padding(.horizontal, Spacing.s12)
                        .frame(minHeight: 30)
                        .background(selected ? .white.opacity(0.15) : .clear, in: RoundedRectangle(cornerRadius: 7))
                        .padding(.vertical, Spacing.s6 + 1)
                        .contentShape(.rect)
                        .padding(.vertical, -(Spacing.s6 + 1))
                    }
                    .buttonStyle(.plain)
                    .accessibilityAddTraits(selected ? .isSelected : [])
                }
            }
            .padding(Spacing.s4)
            .background(.black.opacity(0.25), in: RoundedRectangle(cornerRadius: 10))
        }
        .scrollIndicators(.hidden)
        .scrollBounceBehavior(.basedOnSize)
    }
}
