import Core
import SwiftUI

/// Web's episode chip (`MarkChip.tsx` + `EpisodeChip.tsx`), shared by
/// `WatchHistorySheet`, its `Legend`, and `UpToSheet`:
/// - `E01`…`E99` with a leading 11 pt state glyph (`eye.fill`, `circle`,
///   `arrow.right`, or `skipped13`).
/// - Monochrome white palette matching web exactly:
///   - `open`: `white/6` fill, `white/60` text, `1 pt` `white/10` ring
///   - `watched`: `white/17` fill, `white` text (NO cyan!)
///   - `undated`: `white/9` fill, `white/85` text, `1.5 pt` dashed `white/38` outline
///   - `next`: `white/6` fill, `white` text, `1.5 pt` cyan ring (the one cyan cue)
///   - `skipped`: clear fill, `white/60` strikethrough text, `1 pt` `white/8` ring
///   - `unaired`: `white/6` at `0.30` opacity
struct MarkChip: View {
    enum State: Equatable {
        case open
        case watched
        case undated
        case next
        case skipped
        case unaired

        static func from(_ item: SeriesHistory.EpisodeItem, isNextUp: Bool) -> State {
            switch item.mark {
            case .unaired: .unaired
            case .skipped: .skipped
            case .undated: .undated
            case .watched: item.dateUnknown ? .undated : .watched
            case .next: .next
            case .open, .unknown: isNextUp ? .next : .open
            }
        }
    }

    enum Overlay: Equatable {
        case run
        case unrun
        case target
        case preview
        case struck
    }

    let label: String
    let state: State
    var overlay: Overlay? = nil
    var groundColor: Color = Color(white: 0.08)
    var busy = false
    var compact = false
    var tight = false

    private static let cornerRadius: CGFloat = 9

    var body: some View {
        let shape = RoundedRectangle(cornerRadius: Self.cornerRadius)
        let struck = state == .skipped || overlay == .struck
        let look = self.look

        HStack(spacing: tight ? 4 : 5) {
            if busy {
                ProgressView()
                    .controlSize(.mini)
                    .tint(.white)
                    .frame(width: 11, height: 11)
            } else {
                glyph(state == .skipped ? .skip : look.mark)
            }
            Text(verbatim: label)
                .kitFont(.caption, weight: .medium)
                .monospacedDigit()
                .strikethrough(struck)
                .lineLimit(1)
                .minimumScaleFactor(0.85)
        }
        .foregroundStyle(.white.opacity(look.ink))
        .padding(.horizontal, compact ? 7 : (tight ? 5 : 9))
        .frame(maxWidth: .infinity)
        .frame(height: compact ? 24 : 32)
        .background(.white.opacity(look.fill), in: shape)
        .overlay {
            drawn(look.border, on: shape)
        }
        .opacity(state == .unaired && overlay == nil ? 0.3 : 1)
    }

    private enum Mark { case eye, ring, next, skip }

    private enum Border {
        case line(Color, CGFloat)
        case dashed
        /// A gap in the ground's colour, then a white ring.
        case target
    }

    private struct Look {
        let mark: Mark
        let fill: Double
        let ink: Double
        var border: Border?
    }

    /// What it shows: the overlay's look over the state's own, though a
    /// skipped chip keeps its glyph under one.
    private var look: Look {
        switch overlay {
        case .preview: Look(mark: .eye, fill: 0.22, ink: 1, border: .line(.white.opacity(0.35), 1))
        case .run: Look(mark: .eye, fill: 0.24, ink: 1, border: .line(.white.opacity(0.6), 1.5))
        case .target: Look(mark: .eye, fill: 0.30, ink: 1, border: .target)
        case .struck: Look(mark: .ring, fill: 0, ink: 0.6, border: .line(.white.opacity(0.12), 1))
        case .unrun: Look(mark: .ring, fill: 0, ink: 0.6, border: .line(.white.opacity(0.45), 1.5))
        case nil:
            switch state {
            case .open, .unaired: Look(mark: .ring, fill: 0.06, ink: 0.6, border: .line(.white.opacity(0.1), 1))
            case .next: Look(mark: .next, fill: 0.06, ink: 1, border: .line(.cyan, 1.5))
            case .undated: Look(mark: .eye, fill: 0.09, ink: 0.85, border: .dashed)
            case .watched: Look(mark: .eye, fill: 0.17, ink: 1)
            case .skipped: Look(mark: .skip, fill: 0, ink: 0.6, border: .line(.white.opacity(0.08), 1))
            }
        }
    }

    @ViewBuilder
    private func glyph(_ mark: Mark) -> some View {
        switch mark {
        case .eye:
            GlyphIcon(systemName: "eye.fill", size: 11, weight: .semibold)
                .opacity(0.65)
                .accessibilityHidden(true)
        case .next:
            GlyphIcon(systemName: "arrow.right", size: 11, weight: .bold)
                .accessibilityHidden(true)
        case .skip:
            GlyphIcon(glyph: .skipped13, size: 11)
                .opacity(0.65)
                .accessibilityHidden(true)
        case .ring:
            Circle()
                .strokeBorder(lineWidth: 1.4)
                .frame(width: 9, height: 9)
                .frame(width: 11, height: 11)
                .opacity(0.65)
                .accessibilityHidden(true)
        }
    }

    @ViewBuilder
    private func drawn(_ border: Border?, on shape: RoundedRectangle) -> some View {
        switch border {
        case let .line(color, width):
            shape.strokeBorder(color, lineWidth: width)
        case .dashed:
            shape.strokeBorder(.white.opacity(0.38), style: StrokeStyle(lineWidth: 1.5, dash: [3.5, 2.5]))
        case .target:
            shape
                .stroke(groundColor, lineWidth: 2)
                .padding(-1)
                .overlay {
                    RoundedRectangle(cornerRadius: Self.cornerRadius + 2)
                        .stroke(.white, lineWidth: 2)
                        .padding(-3)
                }
        case nil:
            EmptyView()
        }
    }

    static func episodeLabel(_ number: Int) -> String {
        String(format: "E%02d", number)
    }
}
