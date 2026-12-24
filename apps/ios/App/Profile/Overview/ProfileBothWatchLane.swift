import Core
import SwiftUI

/// Web `BothWatch` (`visitor/BothWatch.tsx` + `lib/profile/bothCopy.ts`):
/// match-tier dot (`#8fdc5a`..), shared count pill, `"All shared ›"` header link,
/// up to 4 (the server's cap) borderless `bg-white/4` rows with `48 × 72` posters and tier-tinted
/// relation line.
struct ProfileBothWatchLane: View {
    let bothWatch: ProfileOverview.BothWatch
    let matchLevel: SeriesMe.TasteLevel?
    var onAllShared: () -> Void = {}

    @Environment(\.redactionReasons) private var redaction

    var body: some View {
        let theme = TasteLevelTheme.resolve(matchLevel, redaction: redaction)
        let items = bothWatch.items

        ProfileLaneCard(
            title: "You both watch",
            dotColor: theme.color,
            hollow: items.isEmpty,
            count: bothWatch.sharedCount,
            headerTrailing: {
                if !items.isEmpty {
                    HeadLink(title: "All shared", action: onAllShared)
                }
            },
            content: {
                if items.isEmpty {
                    ProfileEmptyState(
                        glyph: .users16,
                        title: "Nothing shared yet",
                        subtitle: "Series you both have will show up here."
                    )
                } else {
                    VStack(alignment: .leading, spacing: 10) {
                        ForEach(items) { item in
                            rowView(item, tierColor: theme.color)
                        }
                    }
                }
            }
        )
    }

    private func rowView(_ item: ProfileOverview.BothWatchItem, tierColor: Color) -> some View {
        let route = SeriesRoute(id: item.seriesId, source: "profile-both-watch", color: item.backdropColor)
        let facts = item.factsLine
            .split(separator: "·")
            .map { $0.trimmingCharacters(in: .whitespaces) }
            .filter { !$0.isEmpty }

        return NavigationLink(value: route) {
            ProfileLaneRow {
                HStack(alignment: .center, spacing: Spacing.s16) {
                    Picture(item.poster, .poster, radius: 5, title: item.title)
                        .frame(width: 48, height: 72)

                    VStack(alignment: .leading, spacing: Spacing.s4) {
                        HStack(alignment: .firstTextBaseline, spacing: 10) {
                            Text(item.title)
                                .kitFont(.bodySm, weight: .semibold)
                                .foregroundStyle(.white)
                                .lineLimit(1)
                            Spacer(minLength: 0)
                            if let nextLabel = item.nextLabel, !nextLabel.isEmpty {
                                Text(nextLabel)
                                    .kitFont(.caption, weight: .medium)
                                    .monospacedDigit()
                                    .foregroundStyle(toneColor(item.nextTone))
                                    .lineLimit(1)
                            }
                        }

                        if !facts.isEmpty {
                            FlowLayout(spacing: 10, lineSpacing: Spacing.s4) {
                                ForEach(Array(facts.prefix(3).enumerated()), id: \.offset) { _, fact in
                                    MetaItem(text: fact, glyph: ProfileFactGlyph.shared(fact))
                                        .ghostKeepsItsSize()
                                        .fixedSize(horizontal: true, vertical: false)
                                }
                            }
                        }

                        MetaItem(
                            text: item.relationLine,
                            glyph: ProfileFactGlyph.relation(item.relationLine),
                            color: tierColor
                        )
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                }
            }
        }
        .buttonStyle(TileButton())
        .seriesZoomSource(route)
    }

    private func toneColor(_ tone: ProfileOverview.BothWatchItem.NextTone) -> Color {
        // A ghost's date line carries no tone (owner, 9 Dec).
        if redaction.isGhost { return .white.opacity(0.8) }
        return switch tone {
        case .cyan: .cyan
        case .pink: .pinkLight
        case .default, .unknown: .white.opacity(0.8)
        }
    }
}
