import Core
import SwiftUI

/// A Home section under its header (the boards' `k-shead`: title2, the
/// rule, 44 tall, `headGap` to the content): each kind drawn as its board
/// draws it, or the web's failed line with Try again. The header and cards
/// keep the page margin; rows run edge to edge (`EdgeRow`). Pick one has no
/// header: the web gives it none, its title is its accessible name.
struct HomeSectionView: View {
    let section: Home.Section
    let retry: () -> Void

    var body: some View {
        if section.kind == .pickOne, !section.failed {
            PickOneCard(items: section.items)
                .padding(.horizontal, Spacing.page)
                .accessibilityElement(children: .contain)
                .accessibilityLabel(section.title)
        } else {
            VStack(alignment: .leading, spacing: Spacing.headGap) {
                SectionHeader(verbatim: section.title, subtitle: section.subtitle, subtitleSymbol: subtitleSymbol)
                    .padding(.horizontal, Spacing.page)
                if section.failed {
                    RetryLine(message: .homeSectionUnavailable(section.title), retry: retry)
                        .padding(.horizontal, Spacing.page)
                } else {
                    rows
                }
            }
        }
    }

    @ViewBuilder private var rows: some View {
        switch section.kind {
        case .premieres: PremieresRow(items: section.items)
        case .newThisWeek: NewThisWeekRow(items: section.items)
        case .topPicks, .hiddenGems, .pickOne, .spotlight, .unknown:
            PosterRow(items: section.items, source: section.kind.rawValue)
        }
    }

    /// The subtitles' symbols: the web's icons (`Sections.tsx`,
    /// `PremieresRow`) as SF Symbols.
    private var subtitleSymbol: String? {
        switch section.kind {
        case .hiddenGems: "sparkles"
        case .premieres: "calendar"
        default: nil
        }
    }
}
