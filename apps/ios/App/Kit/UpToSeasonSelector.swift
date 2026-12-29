import Core
import SwiftUI

/// The web's `UpToTabs`: a dark `bg-black/25` strip of seasons with 6 pt
/// progress dots, one scrolling row, shared by the series page's `UpToSheet`
/// and the welcome's `WelcomeUpToPanel`.
struct UpToSeasonSelector: View {
    static let compactLimit = 5

    let seasons: [SeriesHistory.SeasonGroup]
    let activeNumber: Int
    /// Keeps the active season in view (centred as it opens and on each
    /// pick) and the row still when it fits. Off by default, as the series
    /// page's row; the welcome's panel turns it on.
    var followsActive = false
    /// A season's words: the welcome's come from the server (`watched.season`);
    /// the series page's sheet words its own in the app, as the rest of it.
    var label: (Int) -> String = { "Season \($0)" }
    let onSelect: (Int) -> Void

    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    /// One tab's label sets the height even before the seasons arrive.
    static func placeholder(_ label: String) -> some View {
        tabLabel(label)
            .padding(Spacing.s4)
            .hidden()
            .overlay { Ghost(shape: RoundedRectangle(cornerRadius: 10)) }
    }

    private static func tabLabel(_ label: String) -> some View {
        Text(verbatim: label)
            .kitFont(.bodySm, weight: .medium)
            .frame(minHeight: 30)
    }

    var body: some View {
        ScrollViewReader { proxy in
            ScrollView(.horizontal) {
                HStack(spacing: Spacing.s4) {
                    ForEach(seasons) { season in
                        let selected = season.seasonNumber == activeNumber
                        let progress = Progress(of: season)
                        Button {
                            withAnimation(reduceMotion ? nil : .snappy(duration: 0.2)) {
                                onSelect(season.seasonNumber)
                            }
                        } label: {
                            HStack(spacing: 6) {
                                Circle()
                                    .fill(progress.dot)
                                    .frame(width: 6, height: 6)
                                Self.tabLabel(label(season.seasonNumber))
                                    .foregroundStyle(selected ? .white : .white.opacity(0.6))
                            }
                            .padding(.horizontal, Spacing.s12)
                            .background(selected ? .white.opacity(0.15) : .clear, in: RoundedRectangle(cornerRadius: 7))
                            .padding(.vertical, Spacing.s6 + 1)
                            .contentShape(.rect)
                            .padding(.vertical, -(Spacing.s6 + 1))
                        }
                        .buttonStyle(.plain)
                        .id(season.seasonNumber)
                        .accessibilityValue(progress.spoken)
                        .accessibilityAddTraits(selected ? .isSelected : [])
                    }
                }
                .padding(Spacing.s4)
                .background(.black.opacity(0.25), in: RoundedRectangle(cornerRadius: 10))
            }
            .scrollIndicators(.hidden)
            .scrollBounceBehavior(followsActive ? .basedOnSize : .automatic)
            .onAppear {
                guard followsActive else { return }
                proxy.scrollTo(activeNumber, anchor: .center)
            }
            .onChange(of: activeNumber) { _, next in
                guard followsActive else { return }
                withAnimation(reduceMotion ? nil : .snappy(duration: 0.2)) {
                    proxy.scrollTo(next, anchor: .center)
                }
            }
        }
    }

    /// How far a season is watched: its dot, and the same for VoiceOver.
    private enum Progress {
        case none, partly, watched

        init(of season: SeriesHistory.SeasonGroup) {
            self = season.allAiredWatched ? .watched : season.watchedCount > 0 ? .partly : .none
        }

        var dot: Color {
            switch self {
            case .none: .white.opacity(0.25)
            case .partly: .white.opacity(0.6)
            case .watched: .white
            }
        }

        var spoken: Text {
            switch self {
            case .none: Text(verbatim: "")
            case .partly: Text(.seasonPartlyWatched)
            case .watched: Text(.seasonWatched)
            }
        }
    }
}
