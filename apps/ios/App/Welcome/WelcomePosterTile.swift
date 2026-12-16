import Core
import SwiftUI

/// One poster in the Watching or Watched grid, matching prototype `watchTile` /
/// `seenTile` and web `WelcomeTile`: any answered poster dims (`brightness(.35)
/// saturate(.5)`) with its answer label so labels never clash with poster
/// art; only one counted on this step gets the centred white check disc
/// (`WelcomeStanding`), one held for the other step its words instead.
struct WelcomePosterTile: View {
    let tile: WelcomeTile
    let state: WelcomeState?
    let mode: SetupPart
    let standing: WelcomeStanding
    /// The server's words for a series the other step holds: "Watching · {label}"
    let heldWords: String
    let onTap: () -> Void
    let onSeasons: () -> Void

    @Environment(\.pose) private var pose
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    private var answered: Bool {
        standing != .unpicked
    }

    private var answerLabel: String {
        guard let state else { return "" }
        if standing == .held {
            return Welcome.fill(heldWords, ["label": state.label])
        }
        return state.label
    }

    var body: some View {
        let corner: CGFloat = 10
        let shape = RoundedRectangle(cornerRadius: corner)

        VStack(alignment: .leading, spacing: pose == .closed ? Spacing.s8 : 10) {
            Button(action: onTap) {
                Picture(tile.poster ?? "", .poster, radius: corner, title: answered ? "" : tile.title)
                    .saturation(answered ? 0.5 : 1)
                    .overlay {
                        if answered {
                            shape.fill(.black.opacity(0.62))
                                .transition(.opacity)
                        }
                    }
                    .overlay {
                        if answered {
                            VStack(spacing: Spacing.s6) {
                                if standing == .ticked {
                                    ZStack {
                                        Circle().fill(Color.white)
                                        GlyphIcon(glyph: .check13, size: 13)
                                            .foregroundStyle(Color(.ink))
                                    }
                                    .frame(width: 28, height: 28)
                                }

                                Text(verbatim: answerLabel)
                                    .kitFont(.caption, weight: .semibold)
                                    .foregroundStyle(.white)
                                    .multilineTextAlignment(.center)
                                    .lineLimit(2)
                                    .minimumScaleFactor(0.85)
                                    .padding(.horizontal, Spacing.s6)
                            }
                            .transition(
                                reduceMotion
                                    ? .opacity
                                    : .opacity.combined(with: .scale(scale: 0.92))
                            )
                        }
                    }
                    .overlay(alignment: .topLeading) {
                        if !answered, let premiere = tile.premiere, !premiere.isEmpty {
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
                    .animation(reduceMotion ? nil : .snappy(duration: 0.2), value: answerLabel)
            }
            .buttonStyle(TileButton())
            .accessibilityLabel(Text(verbatim: answered ? "\(tile.title), \(answerLabel)" : tile.title))
            .overlay(alignment: .topTrailing) {
                if mode == .watched && standing != .held && tile.premiere == nil {
                    Button(action: onSeasons) {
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
                    .accessibilityLabel(Text(verbatim: "\(tile.title): seen up to a season"))
                }
            }

            VStack(alignment: .leading, spacing: Spacing.s2) {
                Text(verbatim: tile.title)
                    .kitFont(.tileTitle)
                    .foregroundStyle(.white)
                    .lineLimit(1)
                if let subline = tile.subline, !subline.isEmpty {
                    Text(verbatim: subline)
                        .kitFont(.meta)
                        .foregroundStyle(.white.opacity(0.6))
                        .lineLimit(1)
                }
            }
            .accessibilityHidden(true)
        }
    }
}
