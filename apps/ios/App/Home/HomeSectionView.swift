import Core
import SwiftUI

/// A Home section under its header (the web's `RowHeader`: title2 alone,
/// no rule, `headGap` to the content): each kind drawn as its board
/// draws it, or the web's failed line with Try again. The header and cards
/// keep the page margin; rows run edge to edge (`EdgeRow`). The cards (Pick
/// one, What to binge, the stills, the Countdown, What's on) have no header:
/// they head themselves, as the web draws them.
struct HomeSectionView: View {
    let section: Home.Section
    let retry: () async -> Void

    var body: some View {
        if section.kind.headsItself {
            if section.failed {
                selfHeadedRetry
            } else {
                Self.selfHeadedCard(section)
            }
        } else if section.failed || !section.items.isEmpty {
            VStack(alignment: .leading, spacing: Spacing.headGap) {
                SectionHeader(verbatim: section.title, subtitle: section.subtitle, subtitleGlyph: subtitleGlyph, style: .row)
                    .padding(.horizontal, Spacing.page)
                if section.failed {
                    SectionFailedSlot(title: section.title, height: failedReserveHeight, cornerRadius: 14, retry: retry)
                } else {
                    rows
                }
            }
        }
    }

    @ViewBuilder private static func selfHeadedCard(_ section: Home.Section) -> some View {
        switch section.kind {
        case .stills:
            if let stills = section.stills {
                StillsCard(label: section.title, stills: stills)
            }
        case .countdown:
            if let countdown = section.countdown {
                CountdownCard(label: section.title, countdown: countdown)
            }
        case .whatsOn:
            if let whatsOn = section.whatsOn {
                WhatsOnCard(whatsOn: whatsOn, label: section.title)
            }
        case .bingeWall:
            let walls = section.walls
            if !walls.isEmpty {
                BingeWallSection(walls: walls)
            }
        case .pickOne:
            if !section.items.isEmpty {
                PickOneCard(items: section.items)
                    .padding(.horizontal, Spacing.page)
                    .accessibilityElement(children: .contain)
                    .accessibilityLabel(section.title)
            }
        default:
            EmptyView()
        }
    }

    /// As tall as the kind's skeleton: the loading page's own card
    /// (`Home.placeholder`) sizes the box unseen, so a retry that lands
    /// moves the page below as little as a first load does.
    private var selfHeadedRetry: some View {
        let skeleton = Home.placeholder.sections.first { $0.kind == section.kind }
        return Group {
            if let skeleton {
                Self.selfHeadedCard(skeleton)
            }
        }
        .hidden()
        .frame(maxWidth: .infinity)
        .overlay {
            SectionFailedSlot(title: section.title, cornerRadius: 14, fills: true, retry: retry)
        }
    }

    /// Holds the approximate height of a failed row so retries never shift
    /// the rows below (`SectionError` over `RowGhosts` on web).
    private var failedReserveHeight: CGFloat {
        switch section.kind {
        case .premieres: 112
        case .newThisWeek: 240
        default: 220
        }
    }

    @ViewBuilder private var rows: some View {
        switch section.kind {
        case .premieres: PremieresRow(items: section.items)
        case .newThisWeek: NewThisWeekRow(items: section.items)
        default:
            PosterRow(items: section.items, source: section.kind.rawValue)
        }
    }

    /// The web's subtitle icon (`PremieresRow`).
    private var subtitleGlyph: Glyph? {
        section.kind == .premieres ? .calendar13 : nil
    }
}

extension Home.Kind {
    /// A card with its own heading, no row header over it.
    var headsItself: Bool {
        switch self {
        case .pickOne, .bingeWall, .stills, .countdown, .whatsOn: true
        case .spotlight, .topPicks, .newThisWeek, .premieres, .unknown: false
        }
    }
}
