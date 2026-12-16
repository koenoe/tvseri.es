import Core
import SwiftUI

/// Inline "I'm up to…" episode picker inside `WelcomeSeriesCard`: season tabs
/// + full-width equal-column episode buttons inside a translucent glass card,
/// every mark undated ("You can add dates later").
struct WelcomeUpToPanel: View {
    let welcome: Welcome
    let history: SeriesHistory?
    let failed: Bool
    @Binding var selectedSeason: Int
    let onRetry: () async -> Void
    let onPick: (Episode.Ref) -> Void

    @Environment(\.pose) private var pose
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    var body: some View {
        let shape = RoundedRectangle(cornerRadius: 16)
        let columnCount = pose == .closed ? 4 : 5
        let columns = Array(repeating: GridItem(.flexible(), spacing: Spacing.s8), count: columnCount)

        let bodyContent = VStack(alignment: .leading, spacing: Spacing.s16) {
            VStack(alignment: .leading, spacing: Spacing.s4) {
                Text(verbatim: welcome.watching.upTo.title)
                    .kitFont(.bodySm, weight: .semibold)
                    .foregroundStyle(.white)
                Text(verbatim: welcome.watching.upTo.body)
                    .kitFont(.caption)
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
                        followsActive: true,
                        label: { Welcome.fill(welcome.watched.season, ["n": String($0)]) },
                        onSelect: { selectedSeason = $0 }
                    )
                }

                if let active {
                    let grid = LazyVGrid(columns: columns, spacing: Spacing.s8) {
                        ForEach(active.episodes) { episode in
                            let ref = Episode.Ref(seasonNumber: active.seasonNumber, episodeNumber: episode.episodeNumber)
                            let watched = episode.isWatched
                            let aired = episode.isAired
                            Button {
                                onPick(ref)
                            } label: {
                                Text(verbatim: MarkChip.episodeLabel(episode.episodeNumber))
                                    .kitFont(.bodySm, weight: .medium)
                                    .monospacedDigit()
                                    .foregroundStyle(
                                        !aired
                                            ? .white.opacity(0.3)
                                            : watched
                                                ? .white
                                                : .white.opacity(0.9)
                                    )
                                    .frame(maxWidth: .infinity)
                                    .frame(height: 40)
                                    .background(
                                        !aired
                                            ? .white.opacity(0.04)
                                            : watched
                                                ? .white.opacity(0.18)
                                                : .white.opacity(0.06),
                                        in: RoundedRectangle(cornerRadius: 10)
                                    )
                                    .overlay {
                                        RoundedRectangle(cornerRadius: 10)
                                            .strokeBorder(
                                                !aired
                                                    ? .white.opacity(0.07)
                                                    : watched
                                                        ? .white.opacity(0.34)
                                                        : .white.opacity(0.14),
                                                lineWidth: 1
                                            )
                                    }
                                    .contentShape(.rect)
                            }
                            .buttonStyle(.plain)
                            .disabled(!aired)
                            .accessibilityLabel(Text(verbatim: "Up to \(episode.code) \(episode.title)"))
                        }
                    }
                    .id(active.seasonNumber)
                    .transition(.opacity)
                    .animation(reduceMotion ? nil : .easeOut(duration: 0.18), value: active.seasonNumber)

                    let rowCount = max(1, (active.episodes.count + columnCount - 1) / columnCount)
                    if rowCount <= 4 {
                        grid
                            .fixedSize(horizontal: false, vertical: true)
                    } else {
                        ScrollView {
                            grid
                        }
                        .scrollIndicators(.hidden)
                        .frame(height: 196)
                    }

                    if let firstUnaired = active.episodes.first(where: { !$0.isAired }) {
                        let n = String(firstUnaired.episodeNumber)
                        let line = firstUnaired.airDateText.isEmpty
                            ? Welcome.fill(welcome.watching.upTo.notOut, ["n": n])
                            : Welcome.fill(welcome.watching.upTo.outOn, ["n": n, "date": firstUnaired.airDateText])
                        Text(verbatim: line)
                            .kitFont(.caption)
                            .foregroundStyle(Color.pinkLight)
                            .fixedSize(horizontal: false, vertical: true)
                    }
                }
            } else if failed {
                RetryLine(message: "\(welcome.watching.upTo.failed)") {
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
                .padding(.top, Spacing.s4)
        }
        .frame(maxWidth: .infinity, alignment: .leading)

        bodyContent
            .padding(Spacing.s20)
            .background(.ultraThinMaterial, in: shape)
            .background(.white.opacity(0.06), in: shape)
            .overlay {
                shape.strokeBorder(.white.opacity(0.14), lineWidth: 1)
            }
    }
}
