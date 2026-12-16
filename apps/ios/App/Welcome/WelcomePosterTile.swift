import Core
import SwiftUI

/// One poster in the Watching or Watched grid, matching prototype `watchTile` /
/// `seenTile` and web `WelcomeTile`: any answered poster dims (`brightness(.35)
/// saturate(.5)`) with its answer label so labels never clash with poster
/// art; only one counted on this step gets the centred white check disc
/// (`WelcomeStanding`), one held for the other step its words instead.
struct WelcomePosterTile: View {
    let tile: WelcomeTile
    let mode: SetupPart
    let standing: WelcomeStanding
    /// Its words, worded by the server (`WelcomeTileWords`): "Up to S02E05",
    /// "Watching · Up to S02E05", "Up to S2 · Watching"; empty while unpicked
    let answerLabel: String
    /// The season button's words for VoiceOver (`watched.seasons`, filled).
    let seasonsLabel: String
    let onTap: () -> Void
    let onSeasons: () -> Void

    @Environment(\.pose) private var pose
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    private var answered: Bool {
        standing != .unpicked
    }

    /// The poster's corner, which the ghost tile shares.
    static let corner: CGFloat = 10

    var body: some View {
        let shape = RoundedRectangle(cornerRadius: Self.corner)

        VStack(alignment: .leading, spacing: WelcomePosterCaption.gap(for: pose)) {
            Button(action: onTap) {
                Picture(tile.poster ?? "", .poster, radius: Self.corner, title: answered ? "" : tile.title)
                    .saturation(answered ? 0.5 : 1)
                    .overlay {
                        if answered {
                            shape.fill(.black.opacity(0.62))
                                .transition(.opacity)
                        }
                    }
                    .overlay {
                        if answered {
                            WelcomePosterAnswer(label: answerLabel, ticked: standing == .ticked)
                                .transition(
                                    reduceMotion
                                        ? .opacity
                                        : .opacity.combined(with: .scale(scale: 0.92))
                                )
                        }
                    }
                    .overlay(alignment: .topLeading) {
                        if !answered, let premiere = tile.premiere, !premiere.isEmpty {
                            WelcomePremiereBadge(premiere: premiere)
                        }
                    }
                    .animation(reduceMotion ? nil : .snappy(duration: 0.2), value: answerLabel)
            }
            .buttonStyle(TileButton())
            .accessibilityLabel(Text(verbatim: answered ? "\(tile.title), \(answerLabel)" : tile.title))
            .overlay(alignment: .topTrailing) {
                if mode == .watched && standing != .held && tile.premiere == nil {
                    WelcomeSeasonsButton(label: seasonsLabel, action: onSeasons)
                }
            }

            WelcomePosterCaption(content: .words(title: tile.title, subline: tile.subline))
                .accessibilityHidden(true)
        }
    }
}

/// An answered poster's words over its dimmed art, the check disc above
/// them when it counts on this step.
private struct WelcomePosterAnswer: View {
    let label: String
    let ticked: Bool

    var body: some View {
        VStack(spacing: Spacing.s6) {
            if ticked {
                ZStack {
                    Circle().fill(Color.white)
                    GlyphIcon(glyph: .check13, size: 13)
                        .foregroundStyle(Color(.ink))
                }
                .frame(width: 28, height: 28)
            }

            Text(verbatim: label)
                .kitFont(.caption, weight: .semibold)
                .foregroundStyle(.white)
                .multilineTextAlignment(.center)
                .lineLimit(2)
                .minimumScaleFactor(0.85)
                .padding(.horizontal, Spacing.s6)
        }
    }
}

/// A series not out yet: its first air day on the poster's corner.
private struct WelcomePremiereBadge: View {
    let premiere: String

    var body: some View {
        HStack(spacing: Spacing.s4) {
            GlyphIcon(glyph: .calendar13, size: 11)
                .foregroundStyle(.white.opacity(0.85))
            Text(verbatim: premiere)
                .kitFont(.caption, weight: .medium)
                .foregroundStyle(.white)
                .lineLimit(1)
        }
        .padding(.horizontal, Spacing.s8)
        .frame(height: 22)
        .background(.ultraThinMaterial, in: .capsule)
        .background(Color(.ink).opacity(0.55), in: .capsule)
        .padding(Spacing.s6)
    }
}

/// The watched step's layers disc: seen up to a season, in the card.
private struct WelcomeSeasonsButton: View {
    /// The server's words for VoiceOver: "{title}: seen up to a season", filled.
    let label: String
    let action: () -> Void

    var body: some View {
        Button(action: action) {
            ZStack {
                Circle()
                    .fill(Color(red: 15 / 255, green: 20 / 255, blue: 20 / 255).opacity(0.72))
                    .overlay {
                        Circle().strokeBorder(.white.opacity(0.22), lineWidth: 1)
                    }
                GlyphIcon(glyph: .season13, size: 12)
                    .foregroundStyle(.white)
            }
            .frame(width: 28, height: 28)
            .padding(Spacing.s6)
            // 44 pt to touch; the disc stays 6 in from the corner.
            .contentShape(Rectangle().inset(by: -2))
        }
        .buttonStyle(.plain)
        .accessibilityLabel(Text(verbatim: label))
    }
}
