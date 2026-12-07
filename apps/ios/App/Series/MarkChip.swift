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

    private static let cornerRadius: CGFloat = 9

    var body: some View {
        let shape = RoundedRectangle(cornerRadius: Self.cornerRadius)
        let struck = state == .skipped || overlay == .struck

        HStack(spacing: 5) {
            if busy {
                ProgressView()
                    .controlSize(.mini)
                    .tint(.white)
                    .frame(width: 11, height: 11)
            } else {
                glyphView
            }
            Text(verbatim: label)
                .kitFont(.caption, weight: .medium)
                .monospacedDigit()
                .strikethrough(struck)
                .lineLimit(1)
        }
        .foregroundStyle(textColor)
        .padding(.horizontal, compact ? 7 : 9)
        .frame(maxWidth: .infinity)
        .frame(height: compact ? 24 : 32)
        .background(fillColor, in: shape)
        .overlay {
            borderOverlay(shape: shape)
        }
        .opacity(state == .unaired && overlay == nil ? 0.3 : 1)
    }

    private enum VisualMark { case eye, ring, next, skip }

    private var visualMark: VisualMark {
        if state == .skipped { return .skip }
        switch overlay {
        case .run, .preview, .target: return .eye
        case .unrun, .struck: return .ring
        case nil:
            switch state {
            case .watched, .undated: return .eye
            case .next: return .next
            case .skipped: return .skip
            case .open, .unaired: return .ring
            }
        }
    }

    @ViewBuilder
    private var glyphView: some View {
        switch visualMark {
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

    private var fillColor: Color {
        if let overlay {
            switch overlay {
            case .preview: return .white.opacity(0.22)
            case .run: return .white.opacity(0.24)
            case .target: return .white.opacity(0.30)
            case .struck, .unrun: return .clear
            }
        }
        switch state {
        case .open, .unaired, .next: return .white.opacity(0.06)
        case .undated: return .white.opacity(0.09)
        case .watched: return .white.opacity(0.17)
        case .skipped: return .clear
        }
    }

    private var textColor: Color {
        if let overlay {
            switch overlay {
            case .preview, .run, .target: return .white
            case .struck, .unrun: return .white.opacity(0.6)
            }
        }
        switch state {
        case .watched, .next: return .white
        case .undated: return .white.opacity(0.85)
        case .open, .skipped, .unaired: return .white.opacity(0.6)
        }
    }

    @ViewBuilder
    private func borderOverlay(shape: RoundedRectangle) -> some View {
        if let overlay {
            switch overlay {
            case .preview:
                shape.strokeBorder(.white.opacity(0.35), lineWidth: 1)
            case .run:
                shape.strokeBorder(.white.opacity(0.6), lineWidth: 1.5)
            case .struck:
                shape.strokeBorder(.white.opacity(0.12), lineWidth: 1)
            case .unrun:
                shape.strokeBorder(.white.opacity(0.45), lineWidth: 1.5)
            case .target:
                shape
                    .stroke(groundColor, lineWidth: 2)
                    .padding(-1)
                    .overlay {
                        RoundedRectangle(cornerRadius: Self.cornerRadius + 2)
                            .stroke(.white, lineWidth: 2)
                            .padding(-3)
                    }
            }
        } else {
            switch state {
            case .open, .unaired:
                shape.strokeBorder(.white.opacity(0.1), lineWidth: 1)
            case .undated:
                shape.strokeBorder(.white.opacity(0.38), style: StrokeStyle(lineWidth: 1.5, dash: [3.5, 2.5]))
            case .next:
                shape.strokeBorder(Color.cyan, lineWidth: 1.5)
            case .skipped:
                shape.strokeBorder(.white.opacity(0.08), lineWidth: 1)
            case .watched:
                EmptyView()
            }
        }
    }

    static func episodeLabel(_ number: Int) -> String {
        String(format: "E%02d", number)
    }
}

/// Web's `SheetToggle` (`SheetToggle.tsx`): tonal `white/8` capsule with an
/// outline eye when there is still something to mark; transparent with a
/// `white/20` hairline ring and filled eye once complete (`pressed`).
struct SheetToggleButton: View {
    enum Size { case md, sm }

    let title: String
    let pressed: Bool
    var size: Size = .sm
    var disabled = false
    let action: () -> Void

    var body: some View {
        Button(action: action) {
            HStack(spacing: size == .md ? 7 : 6) {
                GlyphIcon(
                    systemName: pressed ? "eye.fill" : "eye",
                    size: size == .md ? 15 : 13,
                    weight: .medium
                )
                .accessibilityHidden(true)
                Text(title)
                    .kitFont(size == .md ? .meta : .caption, weight: .medium)
                    .lineLimit(1)
            }
            .foregroundStyle(pressed ? .white.opacity(0.85) : .white)
            .padding(.leading, size == .md ? 10 : 8)
            .padding(.trailing, size == .md ? 14 : 12)
            .frame(height: size == .md ? 34 : 30)
            .background(pressed ? Color.clear : .white.opacity(0.08), in: .capsule)
            .overlay {
                if pressed {
                    Capsule().strokeBorder(.white.opacity(0.2), lineWidth: 1)
                }
            }
            .padding(.vertical, 6)
            .contentShape(.rect)
            .padding(.vertical, -6)
        }
        .buttonStyle(.plain)
        .disabled(disabled)
        .opacity(disabled ? 0.3 : 1)
        .accessibilityAddTraits(pressed ? [.isToggle, .isSelected] : .isToggle)
    }
}

/// Web's `DateButton` (`DateButton.tsx`): quiet calendar icon button with a
/// generous 44 pt hit target.
struct SheetDateButton: View {
    let label: String
    var disabled = false
    let action: () -> Void

    var body: some View {
        Button(action: action) {
            GlyphIcon(glyph: .calendar13, size: 15)
                .foregroundStyle(.white.opacity(0.7))
                .frame(width: 32, height: 32)
                .background(.white.opacity(0.001), in: RoundedRectangle(cornerRadius: 8))
                .frame(width: 40, height: 40)
                .contentShape(.rect)
        }
        .buttonStyle(.plain)
        .disabled(disabled)
        .opacity(disabled ? 0.3 : 1)
        .accessibilityLabel(label)
    }
}
