import AuthenticationServices
import Core
import SwiftUI

/// The Focus wall (the web's `FocusWall` and `tileLayout`; Show boards, The
/// wall), from the season answer's own plan: Focus, then the open and
/// upcoming tiles (folded behind "Show all N episodes" past the first few),
/// then the watched group. The web's grid in row flow, never backfilled
/// (`RowGrid`): closed one column, each tile its own height; held tall two
/// to a row; open wide Focus on the left display standing beside two tiles,
/// then a tile a display. Tiles in a row share its height; rows are the
/// pose's gutter apart.
struct EpisodeWall: View {
    let season: Season
    /// A still's stand-in when an episode has none: the series' backdrop
    /// (the web's `Still`).
    let standIn: String
    let episodes: Namespace.ID
    var locked: Bool = false
    let onEpisode: (Episode.Ref) -> Void
    var onMarkEpisode: ((EpisodeTile) -> Void)? = nil

    @Environment(\.pose) private var pose
    @Environment(\.leadingPane) private var leadingPane
    @State private var unfolded = false

    var body: some View {
        let openLimit = visibleOpenCount(unfolded: unfolded)
        let open = Array(season.open.prefix(openLimit))
        let focusStandsTall = pose == .wide && open.count >= 2
        let wallGap: CGFloat = switch pose {
        case .closed: Spacing.s12
        case .tall: Spacing.s16
        case .wide: Spacing.s24
        }
        RowGrid(
            columns: pose == .closed ? 1 : 2,
            split: pose == .wide ? leadingPane : nil,
            columnGap: wallGap,
            rowGap: wallGap
        ) {
            if let focus = season.focus {
                WallTile(episode: focus.episode, pill: .primary, episodes: episodes, locked: locked, onEpisode: onEpisode, onMarkEpisode: onMarkEpisode) {
                    FocusTile(focus: focus, standIn: standIn, tall: focusStandsTall)
                }
                .gridSpan(focusStandsTall ? .tall : .row)
            }
            ForEach(open) { episode in
                if episode.mark == .unaired {
                    // Unaired tiles are non-interactive on web (`UpcomingTile`):
                    // no EpisodeSheet with markable controls.
                    EpisodeTileView(episode: episode, standIn: standIn)
                } else {
                    WallTile(episode: episode, pill: .tile, episodes: episodes, locked: locked, onEpisode: onEpisode, onMarkEpisode: onMarkEpisode) {
                        EpisodeTileView(episode: episode, standIn: standIn)
                    }
                }
            }
            if let fold = season.fold, visibleOpenCount(unfolded: false) < season.open.count {
                FoldRow(label: fold.label, open: unfolded) {
                    withAnimation(.snappy) { unfolded.toggle() }
                }
                .sensoryFeedback(.selection, trigger: unfolded)
                .gridSpan(.row)
            }
            if let watched = season.watched, !watched.items.isEmpty {
                WatchedGroup(
                    watched: watched,
                    standIn: standIn,
                    episodes: episodes,
                    locked: locked,
                    onEpisode: onEpisode,
                    onMarkEpisode: onMarkEpisode
                )
                    .padding(.top, Spacing.s4)
                    .gridSpan(.row)
            }
        }
    }

    /// On Held Tall (`pose == .tall`, 2 columns), round a single folded open
    /// tile up to 2 so the row under Focus fills both columns cleanly instead
    /// of leaving an empty half-row beside one small tile.
    private func visibleOpenCount(unfolded: Bool) -> Int {
        let base = season.visibleOpen(wide: pose == .wide, unfolded: unfolded)
        if !unfolded, pose == .tall, season.fold != nil {
            return min(max(base, 2), season.open.count)
        }
        return base
    }
}

/// A tile that opens its episode sheet, zooming out of it, with its EyePill
/// on the still's foot (16 in on Focus, 20 on a tile, 16 up), above the
/// tile's own target as on the web (`OpenEpisodeHit`).
private struct WallTile<Content: View>: View {
    let episode: EpisodeTile
    let pill: EyePill.Variant?
    let episodes: Namespace.ID
    var locked: Bool = false
    let onEpisode: (Episode.Ref) -> Void
    var onMarkEpisode: ((EpisodeTile) -> Void)? = nil
    @ViewBuilder let content: Content

    var body: some View {
        Button {
            onEpisode(episode.ref)
        } label: {
            content
        }
        .buttonStyle(TileButton())
        .matchedTransitionSource(id: SeriesSheet.episode(episode.ref), in: episodes)
        .episodeContextMenu(episode)
        .overlayPreferenceValue(StillBoundsKey.self) { anchor in
            if let pill, let anchor {
                GeometryReader { proxy in
                    let still = proxy[anchor]
                    EyePill(variant: pill, episode: episode, locked: locked, onMark: onMarkEpisode)
                        .padding(.leading, pill == .primary ? Spacing.s16 : Spacing.s20)
                        .padding(.bottom, Spacing.s16)
                        .frame(width: still.width, height: still.height, alignment: .bottomLeading)
                        .offset(x: still.minX, y: still.minY)
                }
            }
        }
    }
}

/// The web's EyePill over a still or on a watched compact row (`EyePill.tsx`):
/// - `primary` (unwatched Focus): cyan edge on cyan tint, 36 tall (44 open wide),
///   "Mark S04E01 watched".
/// - `tile` (unwatched tile): white/20 edge, dark tint, 32 tall, "Mark watched".
/// - `watched` (on any variant): `white/75` edge, dark tint, filled `eye.fill`,
///   watched day / "Watched" (or 36 pt icon-only circle in `.compact`).
/// - `skipped`: `white/20` edge, `white/60`, "Skipped".
struct EyePill: View {
    enum Variant { case primary, tile, compact }

    let variant: Variant
    let episode: EpisodeTile
    var locked: Bool = false
    var onMark: ((EpisodeTile) -> Void)? = nil

    @Environment(AppModel.self) private var model
    @Environment(\.webAuthenticationSession) private var webAuthenticationSession
    @Environment(\.pose) private var pose
    @Environment(\.accessibilityReduceTransparency) private var reduceTransparency
    @State private var markedTick = 0

    var body: some View {
        let signedIn = model.phase == .signedIn
        let isWatched = signedIn && episode.mark.isWatched
        let isSkipped = signedIn && episode.mark == .skipped
        let isPrimary = variant == .primary && !isWatched && !isSkipped
        let iconOnly = variant == .compact && isWatched
        let height: CGFloat = iconOnly ? 40 : spec(isPrimary: isPrimary).height
        let reach = max(0, (44 - height) / 2)

        Group {
            if iconOnly {
                Button {
                    if signedIn {
                        markedTick += 1
                        onMark?(episode)
                    } else {
                        Task { await model.signIn(with: webAuthenticationSession) }
                    }
                } label: {
                    GlyphIcon(systemName: "eye.fill", fitting: Glyph.eye20.drawn(at: 20))
                        .foregroundStyle(.white)
                        .frame(width: 40, height: 40)
                        .background {
                            if reduceTransparency {
                                Circle().fill(PanelGlass.solid)
                            } else {
                                Circle()
                                    .fill(.ultraThinMaterial)
                                    .overlay { Circle().fill(Color(.sRGB, red: 15 / 255, green: 20 / 255, blue: 20 / 255, opacity: 0.62)) }
                            }
                        }
                        .overlay {
                            Circle()
                                .strokeBorder(.white, lineWidth: 2)
                                .allowsHitTesting(false)
                        }
                        .padding(Spacing.s2)
                        .contentShape(.circle)
                        .padding(-Spacing.s2)
                }
                .buttonStyle(PressScale())
            } else {
                Button {
                    if signedIn {
                        markedTick += 1
                        onMark?(episode)
                    } else {
                        Task { await model.signIn(with: webAuthenticationSession) }
                    }
                } label: {
                    let s = spec(isPrimary: isPrimary)
                    HStack(spacing: s.gap) {
                        GlyphIcon(systemName: isWatched ? "eye.fill" : "eye", size: 16)
                            .accessibilityHidden(true)
                        Text(label(isPrimary: isPrimary, isWatched: isWatched, isSkipped: isSkipped))
                            .kitFont(s.font, weight: .medium)
                            .monospacedDigit()
                            .lineLimit(1)
                    }
                    .foregroundStyle(isPrimary || isWatched ? .white : isSkipped ? .white.opacity(0.6) : .white.opacity(0.8))
                    .padding(.leading, s.leading)
                    .padding(.trailing, s.trailing)
                    .frame(height: s.height)
                    .background {
                        if variant != .compact {
                            if reduceTransparency {
                                Capsule().fill(PanelGlass.solid)
                            } else {
                                Capsule().fill(.ultraThinMaterial)
                            }
                        }
                    }
                    .background(reduceTransparency ? Color.clear : tint(isPrimary: isPrimary, isWatched: isWatched), in: .capsule)
                    .overlay { Capsule().strokeBorder(edge(isPrimary: isPrimary, isWatched: isWatched), lineWidth: 2) }
                    .padding(.vertical, reach)
                    .contentShape(.rect)
                    .padding(.vertical, -reach)
                }
                .buttonStyle(PressScale())
            }
        }
        .sensoryFeedback(.success, trigger: markedTick)
        .opacity(locked ? 0.4 : 1)
        .disabled(locked || model.isSigningIn)
        .accessibilityLabel(Text(verbatim: "\(label(isPrimary: isPrimary, isWatched: isWatched, isSkipped: isSkipped)), \(episode.code) \(episode.title)"))
        .accessibilityAddTraits(isWatched ? [.isToggle, .isSelected] : .isToggle)
    }

    private func label(isPrimary: Bool, isWatched: Bool, isSkipped: Bool) -> String {
        if isWatched {
            if let at = episode.record?.at {
                return RelativeDate.when(Date(timeIntervalSince1970: at / 1000), now: .now, capital: true)
            }
            return "Watched"
        }
        if isSkipped { return "Skipped" }
        return isPrimary ? "Mark \(episode.code) watched" : "Mark watched"
    }

    private func spec(isPrimary: Bool) -> (height: CGFloat, leading: CGFloat, trailing: CGFloat, gap: CGFloat, font: KitFont) {
        if isPrimary {
            return pose == .wide
                ? (44, Spacing.s16, Spacing.s20, Spacing.s8 + Spacing.s2, .bodySm)
                : (36, Spacing.s12, Spacing.s16, Spacing.s8, .meta)
        }
        return (32, Spacing.s8 + Spacing.s2, Spacing.s12 + Spacing.s2, Spacing.s8, .caption)
    }

    private func tint(isPrimary: Bool, isWatched: Bool) -> Color {
        if isPrimary {
            return Color(.sRGB, red: 0, green: 180 / 255, blue: 190 / 255, opacity: 0.38)
        }
        if isWatched {
            return Color(.sRGB, red: 15 / 255, green: 20 / 255, blue: 20 / 255, opacity: 0.62)
        }
        return Color(.sRGB, red: 15 / 255, green: 20 / 255, blue: 20 / 255, opacity: 0.5)
    }

    private func edge(isPrimary: Bool, isWatched: Bool) -> Color {
        if isPrimary { return .cyan }
        if isWatched { return .white.opacity(0.75) }
        return .white.opacity(0.2)
    }
}

/// The kit's press: 0.96, no tint.
private struct PressScale: ButtonStyle {
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .scaleEffect(configuration.isPressed && !reduceMotion ? 0.96 : 1)
            .animation(.snappy(duration: 0.15), value: configuration.isPressed)
    }
}

/// "Show all 10 episodes ⌄" (the web's `FoldToggle` with `FOLD_PILL`):
/// centred in a 56 pt row, a 44 pt capsule with a 1 pt dashed white/22
/// edge, its label in `bodySm` 500 white/80 and the 15 pt chevron 8 after
/// it, turning once open ("Show fewer"); pressed it takes the web's hover
/// fill (white/6) and the kit's 0.96.
private struct FoldRow: View {
    let label: String
    let open: Bool
    let action: () -> Void


    var body: some View {
        Button(action: action) {
            HStack(spacing: Spacing.s8) {
                Text(open ? String(localized: .showFewer) : label)
                    .kitFont(.bodySm, weight: .medium)
                GlyphIcon(glyph: .chevronDown15)
                    .rotationEffect(.degrees(open ? 180 : 0))
                    .accessibilityHidden(true)
            }
            .foregroundStyle(.white.opacity(0.8))
            .padding(.horizontal, Spacing.s20)
            .frame(height: 44)
        }
        .buttonStyle(DashedCapsuleStyle())
        .frame(maxWidth: .infinity, minHeight: 56)
    }
}

/// The fold pill's look: the dash drawn natively (`strokeBorder` with a
/// dash pattern), the web's hover fill as the press state.
struct DashedCapsuleStyle: ButtonStyle {
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .background(.white.opacity(configuration.isPressed ? 0.06 : 0), in: .capsule)
            .overlay {
                Capsule().strokeBorder(.white.opacity(0.22), style: StrokeStyle(lineWidth: 1, dash: [3, 3]))
            }
            .contentShape(.capsule)
            .scaleEffect(configuration.isPressed && !reduceMotion ? 0.96 : 1)
            .animation(.snappy(duration: 0.15), value: configuration.isPressed)
    }
}

/// A tile's press: the kit's 0.98 scale, no tint.
struct TileButton: ButtonStyle {
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .contentShape(.rect)
            .scaleEffect(configuration.isPressed && !reduceMotion ? 0.98 : 1)
            .animation(.snappy(duration: 0.15), value: configuration.isPressed)
    }
}
