import Core
import SwiftUI

/// A Home section under its header: each kind drawn as the web draws it,
/// or the web's failed line with Try again.
struct HomeSectionView: View {
    let section: Home.Section
    let retry: () -> Void

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s24) {
            VStack(alignment: .leading, spacing: 0) {
                SectionHeader(verbatim: section.title)
                if !section.subtitle.isEmpty {
                    Text(section.subtitle)
                        .kitFont(.meta)
                        .foregroundStyle(.white.opacity(0.6))
                }
            }
            if section.failed {
                RetryLine(message: .homeSectionUnavailable(section.title), retry: retry)
            } else {
                rows
            }
        }
    }

    @ViewBuilder private var rows: some View {
        switch section.kind {
        case .premieres: PremiereTickets(items: section.items)
        case .newThisWeek: BackdropRow(items: section.items, source: "new-this-week")
        case .pickOne: PickOneCard(items: section.items)
        case .topPicks, .hiddenGems, .spotlight, .unknown: PosterRow(items: section.items, source: section.kind.rawValue)
        }
    }
}
