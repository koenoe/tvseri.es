import Core
import SwiftUI

/// The web's `InProgressLane` + `InProgressRow` (`HOME_LANE` on `BAR_GLASS`):
/// `• In progress` with its count, then a row per series after the one the
/// Up next card holds: poster, title and `N to go`, the segment bar, the
/// episode code with the drip fact or time to finish, and `⋯` for the Remote.
/// One lane for Home's Continue watching and the Library's Overview.
struct InProgressLane: View {
    let count: Int
    let rows: [HomeMe.ContinueItem]
    var onOpenRemote: (HomeMe.ContinueItem, CGRect) -> Void = { _, _ in }
    var onOpenRemoteFromMenu: ((HomeMe.ContinueItem) -> Void)? = nil
    var onOpenHistory: (HomeMe.ContinueItem) -> Void = { _ in }
    /// TWEAKED (the Library's hub): its lane links to the whole Watching
    /// shelf with the profile's own head link (`HeadLink`); Home's
    /// passes nil and draws as before.
    var onAll: (() -> Void)?
    /// Beside the Up next card (Home open wide): the lane takes the row's
    /// height, the card's or its own, whichever is taller, and its rows share
    /// it, each centred in its part with the hairlines midway between them,
    /// as the web's (`lg:items-stretch`, `LANE_BODY`, `LANE_ROW`: `flex-1`).
    var besideCard = false
    /// Home's rows name a synced watch of the last week in place of their
    /// fact ("S02E06 · BBC iPlayer, Mon", the web's `InProgressRow`); the
    /// profile's lane rows don't.
    var showsRecentSync = false

    @Environment(\.kitWide) private var kitWide
    @Environment(\.redactionReasons) private var redactionReasons

    var body: some View {
        let shape = RoundedRectangle(cornerRadius: 12)
        return VStack(alignment: .leading, spacing: Spacing.s8) {
            HStack(spacing: 10) {
                Circle()
                    .fill(Color.cyan)
                    .frame(width: 8, height: 8)
                Text("In progress")
                    .kitFont(.title3)
                    .foregroundStyle(.white)
                // The web's `Badge` `count` (`Lane`).
                BadgePill(text: "\(count)", variant: .count)
                Spacer(minLength: 0)
                if let onAll {
                    HeadLink(title: "All in progress", action: onAll)
                }
            }
            .padding(.horizontal, 2)
            .padding(.top, 2)
            .padding(.bottom, 6)

            VStack(spacing: 0) {
                ForEach(Array(rows.enumerated()), id: \.element.id) { index, item in
                    if index > 0 {
                        Rectangle()
                            .fill(.white.opacity(0.08))
                            .frame(height: 1)
                    }
                    inProgressRow(item)
                        .padding(.vertical, kitWide ? 14 : 12)
                        .frame(maxHeight: fill)
                }
            }
            .frame(maxHeight: fill)
        }
        .padding(kitWide ? 18 : Spacing.s16)
        .frame(maxWidth: .infinity, maxHeight: fill, alignment: .topLeading)
        .background {
            // Web `HOME_LANE` (`BAR_GLASS` surface: `bg-white/[0.03]` + top sheen + top-lit specular hairline)
            WebGlassChrome(shape: shape, tintOpacity: WebGlass.barTintOpacity, includeDropShadow: true)
        }
    }

    /// Stretches only beside the card; stacked, the lane is its rows' height.
    private var fill: CGFloat? { besideCard ? .infinity : nil }

    private func inProgressRow(_ item: HomeMe.ContinueItem) -> some View {
        let route = SeriesRoute(id: item.seriesId, source: "in-progress", color: item.backdropColor, season: item.season)
        let toGo = item.toWatch

        return HStack(alignment: .center, spacing: Spacing.s16) {
            NavigationLink(value: route) {
                HStack(alignment: .center, spacing: Spacing.s16) {
                    Picture(item.poster, .poster, radius: 6, title: item.title)
                        .frame(width: 48, height: 72)
                        // A ghost poster casts none, as the lanes' (`posterDropShadow`).
                        .shadow(color: .black.opacity(redactionReasons.contains(.placeholder) ? 0 : 0.55), radius: 8, y: 6)

                    VStack(alignment: .leading, spacing: 6) {
                        // Row 1: Title + "4 to go" right-aligned
                        HStack(alignment: .firstTextBaseline, spacing: 10) {
                            Text(item.title)
                                .kitFont(.bodySm, weight: .semibold)
                                .foregroundStyle(.white)
                                .lineLimit(1)
                            Spacer(minLength: 0)
                            if toGo > 0 {
                                Text("\(toGo) to go")
                                    .kitFont(.caption)
                                    .monospacedDigit()
                                    .foregroundStyle(.white.opacity(0.6))
                                    .lineLimit(1)
                            }
                        }

                        // Row 2: 6 pt segment bar right under title (uses seasonWatched like web)
                        SegmentBarView(done: item.watchedCount, total: item.totalCount)

                        // Row 3: S02E02 code badge + drip fact OR time to finish (10 pt under segments)
                        HStack(spacing: 10) {
                            // `CodeBadge size="home"`: 50 × 20.
                            BadgePill(text: item.code, variant: .code(minWidth: 50, height: 20))

                            if showsRecentSync, let recent = item.recentSyncLabel, !recent.isEmpty {
                                // The web's row: the words alone, no glyph.
                                Text(recent)
                                    .kitFont(.meta)
                                    .monospacedDigit()
                                    .foregroundStyle(.white.opacity(0.6))
                                    .lineLimit(1)
                            } else if let drip = item.dripFact, !drip.isEmpty {
                                HStack(spacing: Spacing.s4) {
                                    GlyphIcon(glyph: .binge13, size: 12)
                                        .foregroundStyle(.white.opacity(0.6))
                                    Text(drip)
                                        .kitFont(.meta)
                                        .monospacedDigit()
                                        .foregroundStyle(.white.opacity(0.6))
                                        .lineLimit(1)
                                }
                            } else if let finishMinutes = item.timeLeftMinutes, finishMinutes > 0 {
                                HStack(spacing: Spacing.s4) {
                                    GlyphIcon(glyph: .clock13, size: 12)
                                        .foregroundStyle(.white.opacity(0.6))
                                    let suffix = kitWide ? " to finish the season" : " to finish"
                                    Text("\(DurationFormat.minutes(finishMinutes))\(suffix)")
                                        .kitFont(.meta)
                                        .monospacedDigit()
                                        .foregroundStyle(.white.opacity(0.6))
                                        .lineLimit(1)
                                }
                            } else if !item.episodeTitle.isEmpty {
                                Text(item.episodeTitle)
                                    .kitFont(.meta)
                                    .foregroundStyle(.white.opacity(0.6))
                                    .lineLimit(1)
                            }
                            Spacer(minLength: 0)
                        }
                        .padding(.top, Spacing.s4)
                    }
                }
                .contentShape(.rect)
            }
            .buttonStyle(.plain)
            .seriesZoomSource(route)
            .seriesContextMenu(
                for: route.id,
                context: .continueWatching(
                    title: item.title,
                    nextCode: item.code,
                    nextTitle: item.episodeTitle,
                    onOpenRemote: {
                        if let onOpenRemoteFromMenu {
                            onOpenRemoteFromMenu(item)
                        } else {
                            onOpenRemote(item, .zero)
                        }
                    },
                    onOpenHistory: { onOpenHistory(item) }
                ),
                in: RoundedRectangle(cornerRadius: 8)
            )

            MoreCircleButton(accessibilityLabel: "More actions for \(item.title)") { frame in
                onOpenRemote(item, frame)
            }
        }
    }
}
