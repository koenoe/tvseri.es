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
    let onEpisode: (Episode.Ref) -> Void
    var onMarkEpisode: ((EpisodeTile) -> Void)? = nil

    @Environment(\.pose) private var pose
    @Environment(\.leadingPane) private var leadingPane
    @State private var unfolded = false

    var body: some View {
        let openLimit = visibleOpenCount(unfolded: unfolded)
        let open = Array(season.open.prefix(openLimit))
        let focusStandsTall = pose == .wide && open.count >= 2
        RowGrid(
            columns: pose == .closed ? 1 : 2,
            split: leadingPane,
            columnGap: pose.gutter,
            rowGap: pose.gutter
        ) {
            if let focus = season.focus {
                WallTile(episode: focus.episode, pill: .primary, episodes: episodes, onEpisode: onEpisode, onMarkEpisode: onMarkEpisode) {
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
                    WallTile(episode: episode, pill: .tile, episodes: episodes, onEpisode: onEpisode, onMarkEpisode: onMarkEpisode) {
                        EpisodeTileView(episode: episode, standIn: standIn)
                    }
                }
            }
            if let fold = season.fold, visibleOpenCount(unfolded: false) < season.open.count {
                FoldRow(label: fold.label, open: unfolded) {
                    withAnimation(.snappy) { unfolded.toggle() }
                }
                .gridSpan(.row)
            }
            if let watched = season.watched, !watched.items.isEmpty {
                WatchedGroup(watched: watched, episodes: episodes, onEpisode: onEpisode)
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
        .overlayPreferenceValue(StillBoundsKey.self) { anchor in
            if let pill, let anchor {
                GeometryReader { proxy in
                    let still = proxy[anchor]
                    EyePill(variant: pill, episode: episode, onMark: onMarkEpisode)
                        .padding(.leading, pill == .primary ? Spacing.s16 : Spacing.s20)
                        .padding(.bottom, Spacing.s16)
                        .frame(width: still.width, height: still.height, alignment: .bottomLeading)
                        .offset(x: still.minX, y: still.minY)
                }
            }
        }
    }
}

/// The web's EyePill over a still (Guide · Buttons, EyePill): Focus's
/// primary "Mark S04E01 watched" (cyan edge on a cyan tint, 36 tall, 44 open
/// wide) and a tile's "Mark watched" (white/20 edge, 32 tall), each on the
/// standard material. Signed out a press asks to sign in; signed in it marks
/// the episode watched live with haptics.
struct EyePill: View {
    enum Variant { case primary, tile }

    let variant: Variant
    let episode: EpisodeTile
    var onMark: ((EpisodeTile) -> Void)? = nil

    @Environment(AppModel.self) private var model
    @Environment(\.webAuthenticationSession) private var webAuthenticationSession
    @Environment(\.pose) private var pose
    @State private var markedTick = 0

    var body: some View {
        let reach = max(0, (44 - spec.height) / 2)
        let signedIn = model.phase == .signedIn
        Button {
            if signedIn {
                markedTick += 1
                onMark?(episode)
            } else {
                Task { await model.signIn(with: webAuthenticationSession) }
            }
        } label: {
            HStack(spacing: spec.gap) {
                GlyphIcon(systemName: "eye", size: 16)
                    .accessibilityHidden(true)
                Text(label)
                    .kitFont(spec.font, weight: .medium)
                    .monospacedDigit()
                    .lineLimit(1)
            }
            .foregroundStyle(variant == .primary ? .white : .white.opacity(0.8))
            .padding(.leading, spec.leading)
            .padding(.trailing, spec.trailing)
            .frame(height: spec.height)
            .background(.ultraThinMaterial, in: .capsule)
            .background(tint, in: .capsule)
            .overlay { Capsule().strokeBorder(edge, lineWidth: 2) }
            .padding(.vertical, reach)
            .contentShape(.rect)
            .padding(.vertical, -reach)
        }
        .buttonStyle(PressScale())
        .sensoryFeedback(.success, trigger: markedTick)
        .disabled(model.isSigningIn)
        .accessibilityLabel(Text(verbatim: "\(label), \(episode.code) \(episode.title)"))
    }

    private var label: String {
        variant == .primary ? "Mark \(episode.code) watched" : "Mark watched"
    }

    /// The kit's k-eye sizes: primary 36, 12 and 16 in, 13 pt (44, 16 and 20
    /// in, 14 pt open wide); tile 32, 10 and 14 in, 12 pt.
    private var spec: (height: CGFloat, leading: CGFloat, trailing: CGFloat, gap: CGFloat, font: KitFont) {
        switch variant {
        case .primary where pose == .wide: (44, Spacing.s16, Spacing.s20, Spacing.s8 + Spacing.s2, .bodySm)
        case .primary: (36, Spacing.s12, Spacing.s16, Spacing.s8, .meta)
        case .tile: (32, Spacing.s8 + Spacing.s2, Spacing.s12 + Spacing.s2, Spacing.s8, .caption)
        }
    }

    private var tint: Color {
        variant == .primary
            ? Color(.sRGB, red: 0, green: 180 / 255, blue: 190 / 255, opacity: 0.38)
            : Color(.sRGB, red: 15 / 255, green: 20 / 255, blue: 20 / 255, opacity: 0.5)
    }

    private var edge: Color {
        variant == .primary ? .cyan : .white.opacity(0.2)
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
