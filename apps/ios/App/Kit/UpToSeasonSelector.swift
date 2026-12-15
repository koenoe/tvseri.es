import Core
import SwiftUI

/// Single-row horizontally scrollable season selector shared by Welcome's
/// `WelcomeUpToPanel` and the series page's `UpToSheet`: keeps every season on
/// one clean row with watched-progress dots and auto-scrolls the active season
/// into view without popping a floating dropdown over the card.
struct UpToSeasonSelector: View {
    static let compactLimit = 5

    let seasons: [SeriesHistory.SeasonGroup]
    let activeNumber: Int
    let onSelect: (Int) -> Void

    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    var body: some View {
        ScrollViewReader { proxy in
            ScrollView(.horizontal) {
                HStack(spacing: Spacing.s4) {
                    ForEach(seasons) { season in
                        let selected = season.seasonNumber == activeNumber
                        Button {
                            withAnimation(reduceMotion ? nil : .snappy(duration: 0.2)) {
                                onSelect(season.seasonNumber)
                            }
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
                        .id(season.seasonNumber)
                        .accessibilityAddTraits(selected ? .isSelected : [])
                    }
                }
                .padding(Spacing.s4)
                .background(.black.opacity(0.25), in: RoundedRectangle(cornerRadius: 10))
            }
            .scrollIndicators(.hidden)
            .scrollBounceBehavior(.basedOnSize)
            .onAppear {
                proxy.scrollTo(activeNumber, anchor: .center)
            }
            .onChange(of: activeNumber) { _, next in
                withAnimation(reduceMotion ? nil : .snappy(duration: 0.2)) {
                    proxy.scrollTo(next, anchor: .center)
                }
            }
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
}
