import Core
import SwiftUI

/// A Home section under its header (the web's `RowHeader`: title2 alone,
/// no rule, `headGap` to the content): each kind drawn as its board
/// draws it, or the web's failed line with Try again. The header and cards
/// keep the page margin; rows run edge to edge (`EdgeRow`). Pick one, the
/// feature and the toy have no header: their cards head themselves, as the
/// boards and the web draw them.
struct HomeSectionView: View {
    let section: Home.Section
    let retry: () -> Void

    var body: some View {
        if section.kind == .feature {
            if section.failed {
                selfHeadedRetry
            } else if let feature = section.feature {
                FeatureCard(feature: feature)
            }
        } else if section.kind == .toy {
            if section.failed {
                selfHeadedRetry
            } else if let toy = section.toy {
                ToyCard(toy: toy)
            }
        } else if section.kind == .pickOne {
            if section.failed {
                selfHeadedRetry
            } else if !section.items.isEmpty {
                PickOneCard(items: section.items)
                    .padding(.horizontal, Spacing.page)
                    .accessibilityElement(children: .contain)
                    .accessibilityLabel(section.title)
            }
        } else if section.failed || !section.items.isEmpty {
            VStack(alignment: .leading, spacing: Spacing.headGap) {
                SectionHeader(verbatim: section.title, subtitle: section.subtitle, subtitleGlyph: subtitleGlyph, style: .row)
                    .padding(.horizontal, Spacing.page)
                if section.failed {
                    ZStack {
                        Ghost(shape: RoundedRectangle(cornerRadius: 14), look: .failed)
                            .frame(height: failedReserveHeight)
                        RetryLine(message: .homeSectionUnavailable(section.title), retry: retry)
                            .padding(.horizontal, Spacing.s16)
                    }
                    .padding(.horizontal, Spacing.page)
                } else {
                    rows
                }
            }
        }
    }

    private var selfHeadedRetry: some View {
        ZStack {
            Ghost(shape: RoundedRectangle(cornerRadius: 14), look: .failed)
                .frame(height: failedReserveHeight)
            RetryLine(message: .homeSectionUnavailable(section.title), retry: retry)
                .padding(.horizontal, Spacing.s16)
        }
        .padding(.horizontal, Spacing.page)
    }

    /// Holds the approximate height of the failed section so retries never shift
    /// the rows below (`SectionError` over `RowGhosts` on web).
    private var failedReserveHeight: CGFloat {
        switch section.kind {
        case .premieres: 112
        case .newThisWeek: 240
        case .feature, .toy, .pickOne: 260
        default: 220
        }
    }

    @ViewBuilder private var rows: some View {
        switch section.kind {
        case .premieres: PremieresRow(items: section.items)
        case .newThisWeek: NewThisWeekRow(items: section.items)
        case .topPicks, .hiddenGems, .pickOne, .spotlight, .feature, .toy, .unknown:
            PosterRow(items: section.items, source: section.kind.rawValue)
        }
    }

    /// The web's subtitle icons (`Sections.tsx`, `PremieresRow`).
    private var subtitleGlyph: Glyph? {
        switch section.kind {
        case .hiddenGems: .variantBurst13
        case .premieres: .calendar13
        default: nil
        }
    }
}
