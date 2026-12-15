import Core
import SwiftUI

/// Season selector shared by Welcome's `WelcomeUpToPanel` and the series
/// page's `UpToSheet`.
/// - Up to 5 seasons: single-row pill strip with watched-progress dots.
/// - 6+ seasons: compact `‹` | `● Season N / M ⌄` (`Menu`) | `›` control so
///   20–36 season shows never require endless horizontal scrolling.
struct UpToSeasonSelector: View {
    static let compactLimit = 5

    let seasons: [SeriesHistory.SeasonGroup]
    let activeNumber: Int
    let onSelect: (Int) -> Void

    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    var body: some View {
        if seasons.count > Self.compactLimit {
            compactMenu
        } else {
            tabStrip
        }
    }

    private var compactMenu: some View {
        let index = seasons.firstIndex { $0.seasonNumber == activeNumber } ?? 0
        let active = seasons[safe: index] ?? seasons.first
        let prev = index > 0 ? seasons[index - 1] : nil
        let next = index + 1 < seasons.count ? seasons[index + 1] : nil

        return HStack(spacing: Spacing.s4) {
            Button {
                if let prev { select(prev.seasonNumber) }
            } label: {
                GlyphIcon(glyph: .chevronLeft16, size: 14)
                    .foregroundStyle(.white.opacity(prev == nil ? 0.25 : 0.7))
                    .frame(width: 30, height: 30)
                    .contentShape(.rect)
            }
            .buttonStyle(.plain)
            .disabled(prev == nil)
            .accessibilityLabel(Text("Previous season"))

            Menu {
                ForEach(seasons) { season in
                    Button {
                        select(season.seasonNumber)
                    } label: {
                        let title = seasonMenuLabel(season)
                        if season.seasonNumber == active?.seasonNumber {
                            Label(title, systemImage: "checkmark")
                        } else {
                            Text(verbatim: title)
                        }
                    }
                }
            } label: {
                HStack(spacing: Spacing.s6) {
                    if let active {
                        Circle()
                            .fill(dotColor(for: active))
                            .frame(width: 6, height: 6)
                    }
                    Text(verbatim: "Season \(active?.seasonNumber ?? activeNumber)")
                        .kitFont(.bodySm, weight: .medium)
                        .monospacedDigit()
                        .foregroundStyle(.white)
                    Text(verbatim: "/ \(seasons.count)")
                        .kitFont(.caption)
                        .monospacedDigit()
                        .foregroundStyle(.white.opacity(0.5))
                    GlyphIcon(glyph: .chevronDown15, size: 13)
                        .foregroundStyle(.white.opacity(0.6))
                }
                .padding(.horizontal, Spacing.s12)
                .frame(minHeight: 30)
                .background(.white.opacity(0.15), in: RoundedRectangle(cornerRadius: 7))
                .padding(.vertical, Spacing.s6 + 1)
                .contentShape(.rect)
                .padding(.vertical, -(Spacing.s6 + 1))
            }
            .buttonStyle(.plain)
            .accessibilityLabel(Text(verbatim: "Season \(active?.seasonNumber ?? activeNumber) of \(seasons.count)"))

            Button {
                if let next { select(next.seasonNumber) }
            } label: {
                GlyphIcon(glyph: .chevronRight16, size: 14)
                    .foregroundStyle(.white.opacity(next == nil ? 0.25 : 0.7))
                    .frame(width: 30, height: 30)
                    .contentShape(.rect)
            }
            .buttonStyle(.plain)
            .disabled(next == nil)
            .accessibilityLabel(Text("Next season"))
        }
        .padding(Spacing.s4)
        .background(.black.opacity(0.25), in: RoundedRectangle(cornerRadius: 10))
    }

    private var tabStrip: some View {
        ScrollView(.horizontal) {
            HStack(spacing: Spacing.s4) {
                ForEach(seasons) { season in
                    let selected = season.seasonNumber == activeNumber
                    Button {
                        select(season.seasonNumber)
                    } label: {
                        HStack(spacing: 6) {
                            Circle()
                                .fill(dotColor(for: season))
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

    private func select(_ seasonNumber: Int) {
        withAnimation(reduceMotion ? nil : .snappy(duration: 0.2)) {
            onSelect(seasonNumber)
        }
    }

    private func dotColor(for season: SeriesHistory.SeasonGroup) -> Color {
        if season.allAiredWatched {
            return .white
        }
        if season.watchedCount > 0 {
            return .white.opacity(0.6)
        }
        return .white.opacity(0.25)
    }

    private func seasonMenuLabel(_ season: SeriesHistory.SeasonGroup) -> String {
        if season.allAiredWatched {
            return "Season \(season.seasonNumber) · Watched"
        }
        if season.watchedCount > 0 {
            return "Season \(season.seasonNumber) · \(season.watchedCount) watched"
        }
        return "Season \(season.seasonNumber)"
    }
}

private extension Collection {
    subscript(safe index: Index) -> Element? {
        indices.contains(index) ? self[index] : nil
    }
}
