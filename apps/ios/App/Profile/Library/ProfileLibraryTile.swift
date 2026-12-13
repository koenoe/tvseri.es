import Artwork
import Core
import SwiftUI

/// Web `LibraryTile` (`TileBody.tsx` + `TileOverlays.tsx` + `PosterCaption`):
/// `2:3` poster with bottom 40% scrim + `ProgressTrack`, owner heart / `MoreCircleButton`,
/// visitor `RelationPill(.tile)` + `CircleActionButton(.bookmark20)`, select-mode check ring,
/// truncated title, `BadgePill(.code)`, and left-aligned single fact or trailing fact beside `BadgePill`.
struct ProfileLibraryTile: View {
    let tile: ProfileLibrary.Tile
    let isOwner: Bool
    let showHeart: Bool
    let isSelecting: Bool
    let isSelected: Bool
    let onToggleSelect: () -> Void
    let onToggleWatchlist: (Bool) -> Void
    let onOpenRemote: (CGRect) -> Void
    /// The shelf the tile is on: the owner's Watching shelf long-presses as
    /// In progress (the Remote), the owner's Stopped shelf offers Watching
    /// again before the series' state is in.
    var shelf: ProfileLibrary.Shelf = .all

    @Environment(\.pose) private var pose
    @Environment(\.kitWide) private var kitWide

    private var menuTile: SeriesMenuTile {
        SeriesMenuTile(
            id: tile.id,
            title: tile.title,
            poster: tile.poster,
            hasAired: tile.hasAired,
            stopped: isOwner && shelf == .stopped
        )
    }

    private var menuSurface: SeriesMenu.Surface {
        isOwner && shelf == .watching ? .watchingShelf : .libraryShelf
    }

    var body: some View {
        let route = SeriesRoute(
            id: tile.id,
            source: "profile-library",
            season: tile.historySeason,
            hasAired: tile.hasAired
        )

        VStack(alignment: .leading, spacing: 10) {
            ZStack(alignment: .topTrailing) {
                if isSelecting {
                    Button(action: onToggleSelect) {
                        posterView
                            .scaleEffect(isSelected ? 0.96 : 1)
                            .overlay {
                                if !isSelected {
                                    RoundedRectangle(cornerRadius: 10)
                                        .fill(.black.opacity(0.14))
                                        .allowsHitTesting(false)
                                }
                            }
                            .overlay {
                                if isSelected {
                                    RoundedRectangle(cornerRadius: 10)
                                        .strokeBorder(.white, lineWidth: 2)
                                }
                            }
                            .animation(.snappy(duration: 0.16), value: isSelected)
                    }
                    .buttonStyle(TileButton())
                    .accessibilityLabel(isSelected ? "Deselect \(tile.title)" : "Select \(tile.title)")
                } else {
                    NavigationLink(value: route) {
                        posterView
                    }
                    .buttonStyle(TileButton())
                    // The poster draws no words of its own (QA 11 Dec).
                    .accessibilityLabel(tile.title)
                    .seriesZoomSource(route)
                    .seriesContextMenu(menuTile, on: menuSurface, in: RoundedRectangle(cornerRadius: 10))
                }

                if isSelecting {
                    selectCheckCircle
                        .padding(Spacing.s8)
                        .allowsHitTesting(false)
                        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
                } else if isOwner {
                    if showHeart && tile.heart {
                        heartBadge
                            .padding(Spacing.s8)
                            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
                            .allowsHitTesting(false)
                    }

                    MoreCircleButton(diameter: MoreCircleButton.compactDiameter, accessibilityLabel: "More actions for \(tile.title)") { frame in
                        onOpenRemote(frame)
                    }
                    .padding(Spacing.s8)
                } else if let relation = tile.visitorRelation {
                    if relation.canAddWatchlist {
                        CircleActionButton(
                            glyph: .bookmark20,
                            activeGlyph: .bookmarkFilled24,
                            isActive: relation.onWatchlist,
                            size: 32,
                            accessibilityLabel: relation.onWatchlist
                                ? "Remove \(tile.title) from watchlist"
                                : "Add \(tile.title) to watchlist"
                        ) {
                            onToggleWatchlist(relation.onWatchlist)
                        }
                        .padding(Spacing.s8)
                    }

                    RelationPill(
                        badge: ProfileRelationBadge(kind: relation.kind, label: relation.label),
                        variant: .tile
                    )
                    .padding(pose == .closed ? Spacing.s6 : Spacing.s8)
                    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .bottomLeading)
                    .allowsHitTesting(false)
                }
            }

            captionView
        }
    }

    private var posterView: some View {
        let shape = RoundedRectangle(cornerRadius: 10)
        return ZStack(alignment: .bottom) {
            Picture(tile.poster, .poster, radius: 10, title: tile.title)
                .aspectRatio(2 / 3, contentMode: .fit)

            if let line = tile.line {
                LinearGradient(
                    stops: [
                        .init(color: .clear, location: 0.6),
                        .init(color: Color(.sRGB, red: 15 / 255, green: 20 / 255, blue: 20 / 255, opacity: 0.85), location: 1),
                    ],
                    startPoint: .top,
                    endPoint: .bottom
                )
                .allowsHitTesting(false)

                ProgressTrack(aired: line.aired, airing: tile.airing, watched: line.watched)
                    .padding(.horizontal, Spacing.s8)
                    .padding(.bottom, Spacing.s8)
            }
        }
        .overlay(alignment: .topTrailing) {
            if isOwner && !isSelecting {
                RadialGradient(
                    colors: [
                        Color(.sRGB, red: 15 / 255, green: 20 / 255, blue: 20 / 255, opacity: 0.7),
                        .clear,
                    ],
                    center: .topTrailing,
                    startRadius: 0,
                    endRadius: 56
                )
                .frame(width: 80, height: 80)
                .allowsHitTesting(false)
            }
        }
        .clipShape(shape)
    }

    private var heartBadge: some View {
        ZStack {
            Circle()
                .fill(Color(.sRGB, red: 15 / 255, green: 20 / 255, blue: 20 / 255, opacity: 0.6))
            GlyphIcon(glyph: .heartFilled16, size: 13)
                .foregroundStyle(.white)
        }
        .frame(width: 26, height: 26)
        .accessibilityLabel("Favourite")
    }

    private var selectCheckCircle: some View {
        ZStack {
            if isSelected {
                Circle().fill(.white)
                GlyphIcon(glyph: .check16, size: 16)
                    .foregroundStyle(Color.ink)
            } else {
                Circle()
                    .fill(Color(.sRGB, red: 15 / 255, green: 20 / 255, blue: 20 / 255, opacity: 0.45))
                    .overlay {
                        Circle().strokeBorder(.white.opacity(0.75), lineWidth: 2)
                    }
            }
        }
        .frame(width: 26, height: 26)
    }

    private var captionView: some View {
        let fact = resolvedFact
        let hasCode = tile.code?.isEmpty == false

        return VStack(alignment: .leading, spacing: Spacing.s4) {
            Text(tile.title)
                .kitFont(kitWide ? .tileTitle : .meta, weight: .semibold)
                .foregroundStyle(.white)
                .lineLimit(1)

            if hasCode, fact != nil {
                ViewThatFits(in: .horizontal) {
                    metaLine(fact: fact, useNarrowText: false, iconOnly: false)
                    if let fact {
                        metaLine(fact: fact, useNarrowText: true, iconOnly: false)
                        if glyph(for: fact.kind) != nil {
                            metaLine(fact: fact, useNarrowText: true, iconOnly: true)
                        }
                    }
                    if let code = tile.code, !code.isEmpty {
                        HStack(spacing: 0) {
                            BadgePill(text: code, variant: .code(minWidth: 0, height: 20))
                            Spacer(minLength: 0)
                        }
                    }
                }
                .frame(height: 20)
            } else if hasCode || fact != nil {
                // A fact alone (no code) fits whole, then narrow, then cut
                // short: at its ideal width it pushed the tile past its
                // column and the row off the grid (owner, 10 Dec).
                ViewThatFits(in: .horizontal) {
                    metaLine(fact: fact, useNarrowText: false, iconOnly: false)
                    metaLine(fact: fact, useNarrowText: true, iconOnly: false)
                    metaLine(fact: fact, useNarrowText: true, iconOnly: false, truncates: true)
                }
                .frame(height: 20)
            }
        }
    }

    private func metaLine(fact: ProfileLibrary.TileFact?, useNarrowText: Bool, iconOnly: Bool, truncates: Bool = false) -> some View {
        let hasCode = tile.code?.isEmpty == false
        return HStack(spacing: kitWide ? Spacing.s12 : Spacing.s8) {
            if let code = tile.code, !code.isEmpty {
                BadgePill(text: code, variant: .code(minWidth: 0, height: 20))
                Spacer(minLength: 0)
            }

            if let fact {
                factView(fact, useNarrowText: useNarrowText, iconOnly: iconOnly, truncates: truncates)
                if !hasCode {
                    Spacer(minLength: 0)
                }
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    private var resolvedFact: ProfileLibrary.TileFact? {
        for fact in tile.meta {
            if pose == .closed && fact.bare {
                continue
            }
            return fact
        }
        return nil
    }

    @ViewBuilder
    private func factView(_ fact: ProfileLibrary.TileFact, useNarrowText: Bool, iconOnly: Bool, truncates: Bool) -> some View {
        let displayText = (useNarrowText || pose == .closed) ? (fact.narrowText ?? fact.text) : fact.text
        let glyph = glyph(for: fact.kind)
        if !iconOnly || glyph != nil {
            HStack(spacing: Spacing.s6) {
                if let glyph {
                    GlyphIcon(glyph: glyph, size: 13)
                        .accessibilityHidden(true)
                }
                if !iconOnly {
                    Text(displayText)
                        .kitFont(kitWide ? .meta : .caption)
                        .monospacedDigit()
                        .lineLimit(1)
                        .fixedSize(horizontal: !truncates, vertical: false)
                }
            }
            .foregroundStyle(.white.opacity(0.6))
        }
    }

    private func glyph(for kind: ProfileLibrary.TileFact.Kind) -> Glyph? {
        switch kind {
        case .binge: .binge13
        case .snoozed: .pauseCircle16
        case .favourite: .heart13
        case .watchlist: .bookmark13
        case .finished, .upToDate: .complete13
        case .stopped: .stop13
        case .watching: .eye13
        case .nextEpisode, .ended: .calendar13
        case .ongoing: .onAir13
        case .runtime: .clock13
        case .seen, .plain, .unknown: nil
        }
    }
}
