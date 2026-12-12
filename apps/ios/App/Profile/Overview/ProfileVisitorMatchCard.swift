import AuthenticationServices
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
    var onOpenProofSeries: (SeriesRoute) -> Void = { _ in }

    @Environment(AppModel.self) private var model
    @Environment(\.kitWide) private var kitWide
    @Environment(\.webAuthenticationSession) private var webAuthenticationSession
    @Environment(\.redactionReasons) private var redaction
    @Environment(\.dynamicTypeSize) private var typeSize
    @Environment(\.legibilityWeight) private var legibility

    var body: some View {
        let activeLevel = match.notEnough ? nil : match.level
        let theme = TasteLevelTheme.resolve(activeLevel, redaction: redaction)
        let shape = RoundedRectangle(cornerRadius: 16)
        let isSuper = !match.notEnough && match.level == .super && !redaction.isGhost
        let picks = Array(match.newToYou.prefix(3))

        VStack(alignment: .leading, spacing: Spacing.s20) {
            VStack(alignment: .leading, spacing: Spacing.s12) {
                headerTitle(theme: theme)

                // The count is one line, never wrapped (owner, 11 Dec: beside
                // the meter in a narrow card it ran a letter a line): beside
                // the meter, else under it, else gone.
                ViewThatFits(in: .horizontal) {
                    HStack(spacing: 14) {
                        TasteLevelMeter(level: activeLevel, size: .card)
                        sharedCount
                    }
                    VStack(alignment: .leading, spacing: Spacing.s8) {
                        TasteLevelMeter(level: activeLevel, size: .card)
                        sharedCount
                    }
                    TasteLevelMeter(level: activeLevel, size: .card)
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
            .background {
                if isSuper {
                    shape
                        .fill(Color(.ground))
                        .shadow(color: theme.color.opacity(0.5), radius: 18)
                }
            }
        }
    }

    private var sharedCount: some View {
        HStack(spacing: 5) {
            GlyphIcon(glyph: .show13, size: 13)
            Text("\(match.sharedCount) shared series")
                .kitFont(.caption, weight: .medium, size: 12.5)
                .monospacedDigit()
                .lineLimit(1)
        }
        .foregroundStyle(.white.opacity(0.7))
        .fixedSize()
        .recordsSnapshotFrame("match-shared")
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
        // Two lines held whatever its length, as the web's (`ProofLine.tsx`,
        // `min-h-[2lh]`): two hidden lines in the proof's own type give the
        // box (with its line spacing, which `reservesSpace` leaves out), so
        // the ghost's two lines and a one-line proof stand as tall.
        ZStack(alignment: .topLeading) {
            Text(verbatim: " \n ")
                // A redacted placeholder lays blank lines out as one.
                .unredacted()
                .hidden()
                .accessibilityHidden(true)
                // Two plain bars, as every ghost's text (a redacted proof
                // drew each name's pill and its link underline), drawn in
                // the two lines' box so they never set its height.
                .overlay {
                    if redaction.isGhost {
                        VStack(alignment: .leading, spacing: 0) {
                            GhostLine(.bodySm)
                            GhostLine(.bodySm, width: .fraction(0.45))
                        }
                    }
                }
            if !redaction.isGhost {
                Text(attributedProof(theme: theme))
                    .lineLimit(2)
            }
        }
        .kitFont(.bodySm)
        .environment(\.openURL, OpenURLAction { url in
                guard url.scheme == "tvseries-proof",
                      let idString = url.pathComponents.last,
                      let id = Int(idString) else {
                    return .systemAction
                }
                onOpenProofSeries(SeriesRoute(id: id, source: "profile-match-proof", zoom: false))
                return .handled
            })
    }

    private func attributedProof(theme: TasteLevelTheme) -> AttributedString {
        var result = AttributedString()
        for part in match.proofParts {
            var segment = AttributedString(part.text)
            if part.kind == .series, let id = part.seriesId {
                segment.foregroundColor = .white
                // Through the kit's face, so its weight and Bold Text hold.
                segment.font = Font(KitFont.uiFont(face: .inter, size: 14, weight: .semibold, textStyle: .subheadline, typeSize: typeSize, legibility: legibility))
                segment.underlineStyle = Text.LineStyle(pattern: .solid, color: theme.color.opacity(0.6))
                segment.link = URL(string: "tvseries-proof://series/\(id)")
            } else {
                segment.foregroundColor = .white.opacity(0.6)
            }
            result += segment
        }
        return result
    }

    private var fromLine: some View {
        HStack(spacing: 0) {
            Text("from ")
                .kitFont(.bodySm)
                .foregroundStyle(.white.opacity(0.6))
                .fixedSize()
            Text(username)
                .kitFont(.bodySm, weight: .semibold)
                .foregroundStyle(.white)
                .lineLimit(1)
        }
    }

    private func newToYouGrid(_ picks: [ProfileOverview.MatchNewShow]) -> some View {
        let columns = Array(repeating: GridItem(.flexible(), spacing: Spacing.s12, alignment: .top), count: 3)

        return VStack(alignment: .leading, spacing: 14) {
            // Beside the tag while it fits, else under it, where only the
            // name may truncate: "from" never does (owner, 11 Dec: a narrow
            // card cut both to "f… d…").
            ViewThatFits(in: .horizontal) {
                HStack(spacing: Spacing.s8) {
                    NewToYouTag(variant: .inline)
                    fromLine.fixedSize()
                }
                VStack(alignment: .leading, spacing: Spacing.s8) {
                    NewToYouTag(variant: .inline)
                    fromLine
                }
            }
            .recordsSnapshotFrame("match-new-to-you-head")

            LazyVGrid(columns: columns, spacing: Spacing.s12) {
                ForEach(picks) { pick in
                    let watchlist = model.listState(.watchlist, seriesID: pick.seriesId, fallback: pick.onWatchlist)
                    let onWatchlist = watchlist.isOn ?? pick.onWatchlist
                    let route = SeriesRoute(
                        id: pick.seriesId,
                        source: "profile-match-pick",
                        color: pick.backdropColor
                    )

                    ZStack(alignment: .bottom) {
                        NavigationLink(value: route) {
                            Picture(pick.poster, .poster, radius: 8, title: pick.title)
                                .aspectRatio(2 / 3, contentMode: .fit)
                                .posterDropShadow(cornerRadius: 8, opacity: 0.8, radius: 10, y: 4)
                        }
                        .buttonStyle(TileButton())
                        .seriesZoomSource(route)

                        CircleActionButton(
                            glyph: .bookmark20,
                            activeGlyph: .bookmarkFilled24,
                            isActive: onWatchlist,
                            size: 32,
                            isDisabled: watchlist.isBusy,
                            accessibilityLabel: onWatchlist
                                ? "Remove \(pick.title) from watchlist"
                                : "Add \(pick.title) to watchlist"
                        ) {
                            model.press(
                                .watchlist,
                                seriesID: pick.seriesId,
                                fallback: pick.onWatchlist,
                                toast: toast,
                                signIn: webAuthenticationSession
                            )
                        }
                        .padding(.bottom, Spacing.s8)
                    }
                }
            }
        }
    }

}
