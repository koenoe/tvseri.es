import AuthenticationServices
import Core
import SwiftUI

/// The Focus wall (the web's `FocusWall` and `tileLayout`; Show boards, The
/// wall), from the season answer's own plan: Focus, then the open and
/// upcoming tiles (folded behind "Show all N episodes" past the first few),
/// then the watched group. The web's grid in row flow, never backfilled:
/// closed one column, each tile its own height; held tall two to a row;
/// open wide Focus on the left display with two tiles standing beside it,
/// then two to a row, a tile a display. Tiles in a row share its height;
/// rows are the pose's gutter apart.
struct EpisodeWall: View {
    let season: Season
    let episodes: Namespace.ID
    let onEpisode: (Episode.Ref) -> Void

    @Environment(\.pose) private var pose
    @State private var unfolded = false

    var body: some View {
        VStack(alignment: .leading, spacing: pose.gutter) {
            tiles
            if let fold = season.fold, season.visibleOpen(wide: pose == .wide, unfolded: false) < season.open.count {
                FoldRow(label: fold.label, open: unfolded) {
                    withAnimation(.snappy) { unfolded.toggle() }
                }
            }
            if let watched = season.watched, !watched.items.isEmpty {
                WatchedGroup(watched: watched, episodes: episodes, onEpisode: onEpisode)
                    .padding(.top, Spacing.s4)
            }
        }
    }

    @ViewBuilder private var tiles: some View {
        let open = Array(season.open.prefix(season.visibleOpen(wide: pose == .wide, unfolded: unfolded)))
        if let focus = season.focus {
            if pose == .wide, open.count >= 2 {
                // Focus 2 × 2 with two tiles beside it.
                FoldPanes {
                    focusTile(focus, tall: true)
                } trailing: {
                    VStack(spacing: pose.gutter) {
                        ForEach(open.prefix(2)) { episode in
                            episodeTile(episode)
                        }
                    }
                }
                .fixedSize(horizontal: false, vertical: true)
                rows(Array(open.dropFirst(2)))
            } else {
                focusTile(focus, tall: false)
                rows(open)
            }
        } else {
            rows(open)
        }
    }

    /// The tiles after Focus: one a row closed, two held tall and open wide
    /// (open wide the two are the fold's panes).
    @ViewBuilder private func rows(_ episodes: [EpisodeTile]) -> some View {
        if pose == .closed {
            ForEach(episodes) { episode in
                episodeTile(episode)
            }
        } else {
            let pairs = stride(from: 0, to: episodes.count, by: 2).map { Array(episodes[$0..<min($0 + 2, episodes.count)]) }
            ForEach(pairs, id: \.first?.id) { pair in
                row(pair)
            }
        }
    }

    @ViewBuilder private func row(_ pair: [EpisodeTile]) -> some View {
        if pose == .wide {
            FoldPanes {
                episodeTile(pair[0])
            } trailing: {
                if pair.count > 1 { episodeTile(pair[1]) }
            }
            .fixedSize(horizontal: false, vertical: true)
        } else {
            HStack(alignment: .top, spacing: pose.gutter) {
                episodeTile(pair[0])
                Group {
                    if pair.count > 1 { episodeTile(pair[1]) } else { Color.clear }
                }
                .frame(maxWidth: .infinity)
            }
            .fixedSize(horizontal: false, vertical: true)
        }
    }

    private func focusTile(_ focus: Season.Focus, tall: Bool) -> some View {
        WallTile(episode: focus.episode, pill: .primary, episodes: episodes, onEpisode: onEpisode) {
            FocusTile(focus: focus, tall: tall)
        }
    }

    private func episodeTile(_ episode: EpisodeTile) -> some View {
        WallTile(episode: episode, pill: episode.mark == .unaired ? nil : .tile, episodes: episodes, onEpisode: onEpisode) {
            EpisodeTileView(episode: episode)
        }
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
                    EyePill(variant: pill, code: episode.code, title: episode.title)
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
/// standard material. Signed out a press asks to sign in, as the web's
/// `promptSignIn`; marking comes with the member's slice, so signed in it
/// isn't drawn yet.
struct EyePill: View {
    enum Variant { case primary, tile }

    let variant: Variant
    let code: String
    let title: String

    @Environment(AppModel.self) private var model
    @Environment(\.webAuthenticationSession) private var webAuthenticationSession
    @Environment(\.legibilityWeight) private var legibility
    @Environment(\.pose) private var pose

    var body: some View {
        if model.phase != .signedIn {
            Button {
                Task { await model.signIn(with: webAuthenticationSession) }
            } label: {
                HStack(spacing: spec.gap) {
                    Image(Glyph.eye13.image(bold: legibility == .bold))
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
                .contentShape(.capsule)
            }
            .buttonStyle(PressScale())
            .disabled(model.isSigningIn)
            .accessibilityLabel(Text(verbatim: "\(label), \(code) \(title)"))
        }
    }

    private var label: String {
        variant == .primary ? "Mark \(code) watched" : "Mark watched"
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

    @Environment(\.legibilityWeight) private var legibility

    var body: some View {
        Button(action: action) {
            HStack(spacing: Spacing.s8) {
                Text(open ? String(localized: .showFewer) : label)
                    .kitFont(.bodySm, weight: .medium)
                Image(Glyph.chevronDown15.image(bold: legibility == .bold))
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
