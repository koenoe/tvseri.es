import Core
import SwiftUI

/// Web `MatchCard` (`visitor/MatchCard.tsx` + `ProofLine.tsx` +
/// `NewToYouPicks.tsx`): compatibility card (`bg-black/22`, zero border)
/// with 6-tier radial glow, Super-tier outer bloom, 6-step `TasteLevelMeter`,
/// tappable tier-underlined `ProofLine`, and 3-column `New to you` poster grid
/// with bottom-centered `WatchlistAdd` circles.
struct ProfileVisitorMatchCard: View {
    @Bindable var session: ProfileSession
    let match: ProfileOverview.Match
    let username: String
    let toast: ToastCenter

    @Environment(AppModel.self) private var model
    @Environment(\.kitWide) private var kitWide

    @State private var toggledWatchlist: [Int: Bool] = [:]
    @State private var busyIDs: Set<Int> = []
    @State private var proofRoute: SeriesRoute?

    var body: some View {
        let activeLevel = match.notEnough ? nil : match.level
        let theme = TasteLevelTheme.resolve(activeLevel)
        let shape = RoundedRectangle(cornerRadius: 16)
        let isSuper = !match.notEnough && match.level == .super
        let picks = Array(match.newToYou.prefix(3))

        VStack(alignment: .leading, spacing: Spacing.s20) {
            VStack(alignment: .leading, spacing: Spacing.s12) {
                headerTitle(theme: theme)

                HStack(spacing: 14) {
                    TasteLevelMeter(level: activeLevel, size: .card)

                    HStack(spacing: 5) {
                        GlyphIcon(glyph: .show13, size: 13)
                        Text("\(match.sharedCount) shared \(match.sharedCount == 1 ? "series" : "series")")
                            .font(Font.custom(KitFont.Face.inter.name, size: 12.5, relativeTo: .footnote).weight(.medium))
                            .monospacedDigit()
                    }
                    .foregroundStyle(.white.opacity(0.7))
                }
                .frame(minHeight: 20)
            }

            proofLine(theme: theme)

            if !picks.isEmpty {
                RoundedRectangle(cornerRadius: 2)
                    .fill(.white.opacity(0.08))
                    .frame(height: 2)
                    .accessibilityHidden(true)

                newToYouGrid(picks)
            }
        }
        .padding(.horizontal, Spacing.s20)
        .padding(.top, 22)
        .padding(.bottom, Spacing.s20)
        .background {
            ZStack {
                shape.fill(.black.opacity(0.22))
                RadialGradient(
                    stops: [
                        .init(color: theme.color.opacity(theme.glowTint), location: 0),
                        .init(color: .clear, location: 0.7),
                    ],
                    center: UnitPoint(x: 0.18, y: 0),
                    startRadius: 8,
                    endRadius: 260
                )
            }
            .clipShape(shape)
        }
        .shadow(
            color: isSuper ? theme.color.opacity(0.5) : .clear,
            radius: isSuper ? 18 : 0
        )
        .navigationDestination(item: $proofRoute) { route in
            SeriesScreen(id: route.id)
        }
    }

    @ViewBuilder
    private func headerTitle(theme: TasteLevelTheme) -> some View {
        if !match.notEnough, !theme.word.isEmpty {
            VStack(alignment: .leading, spacing: Spacing.s4) {
                Text("Your compatibility")
                    .kitFont(.bodySm)
                    .foregroundStyle(.white.opacity(0.8))
                Text("\(theme.word).")
                    .kitFont(.title2, weight: .semibold)
                    .foregroundStyle(theme.color)
            }
        } else {
            Text("Not enough shared yet to match you with \(username).")
                .kitFont(.bodySm)
                .foregroundStyle(.white.opacity(0.8))
        }
    }

    private func proofLine(theme: TasteLevelTheme) -> some View {
        Text(attributedProof(theme: theme))
            .kitFont(.bodySm)
            .lineLimit(2)
            .environment(\.openURL, OpenURLAction { url in
                guard url.scheme == "tvseries-proof",
                      let idString = url.pathComponents.last,
                      let id = Int(idString) else {
                    return .systemAction
                }
                proofRoute = SeriesRoute(id: id, source: "profile-match-proof")
                return .handled
            })
    }

    private func attributedProof(theme: TasteLevelTheme) -> AttributedString {
        var result = AttributedString()
        for part in match.proofParts {
            var segment = AttributedString(part.text)
            if part.kind == .series, let id = part.seriesId {
                segment.foregroundColor = .white
                segment.font = Font.custom(KitFont.Face.inter.name, size: 14, relativeTo: .subheadline).weight(.semibold)
                segment.underlineStyle = Text.LineStyle(pattern: .solid, color: theme.color.opacity(0.6))
                segment.link = URL(string: "tvseries-proof://series/\(id)")
            } else {
                segment.foregroundColor = .white.opacity(0.6)
            }
            result += segment
        }
        return result
    }

    private func newToYouGrid(_ picks: [ProfileOverview.MatchNewShow]) -> some View {
        let columns = Array(repeating: GridItem(.flexible(), spacing: Spacing.s12, alignment: .top), count: 3)

        return VStack(alignment: .leading, spacing: 14) {
            HStack(spacing: Spacing.s8) {
                NewToYouTag(variant: .inline)
                HStack(spacing: 0) {
                    Text("from ")
                        .kitFont(.bodySm)
                        .foregroundStyle(.white.opacity(0.6))
                    Text(username)
                        .kitFont(.bodySm, weight: .semibold)
                        .foregroundStyle(.white)
                }
                .lineLimit(1)
            }

            LazyVGrid(columns: columns, spacing: Spacing.s12) {
                ForEach(picks) { pick in
                    let onWatchlist = toggledWatchlist[pick.seriesId] ?? pick.onWatchlist
                    let route = SeriesRoute(
                        id: pick.seriesId,
                        source: "profile-match-pick",
                        color: pick.backdropColor
                    )

                    ZStack(alignment: .bottom) {
                        NavigationLink(value: route) {
                            Picture(pick.poster, .poster, radius: 8, title: pick.title)
                                .aspectRatio(2 / 3, contentMode: .fit)
                                .shadow(color: .black.opacity(0.8), radius: 10, y: 4)
                        }
                        .buttonStyle(TileButton())
                        .seriesZoomSource(route)

                        CircleActionButton(
                            glyph: .plus16,
                            activeGlyph: .check16,
                            isActive: onWatchlist,
                            size: 32,
                            darkGlassFill: true,
                            isDisabled: busyIDs.contains(pick.seriesId),
                            accessibilityLabel: onWatchlist
                                ? "Remove \(pick.title) from watchlist"
                                : "Add \(pick.title) to watchlist"
                        ) {
                            toggleWatchlist(pick, currentlyOn: onWatchlist)
                        }
                        .padding(.bottom, Spacing.s8)
                    }
                }
            }
        }
    }

    private func toggleWatchlist(_ pick: ProfileOverview.MatchNewShow, currentlyOn: Bool) {
        guard !busyIDs.contains(pick.seriesId) else { return }
        busyIDs.insert(pick.seriesId)
        toggledWatchlist[pick.seriesId] = !currentlyOn
        Task {
            defer { busyIDs.remove(pick.seriesId) }
            do {
                _ = try await model.applyMutation(
                    pick.seriesId,
                    region: session.region,
                    command: .setInList(list: .watchlist, value: !currentlyOn)
                )
            } catch {
                toggledWatchlist[pick.seriesId] = currentlyOn
                toast.show("Couldn’t update watchlist.", isError: true)
            }
        }
    }
}
