import Core
import SwiftUI

/// The web's `SyncNoteLink`: Continue watching's line about the viewer's
/// streaming syncs, in the title row open wide (or alone in the slot when
/// nothing is in progress). The refresh glyph (the warning one when a
/// service needs the viewer), the server's words in one truncating line
/// (bold parts white semibold, the " · " white/40), a chevron. `bodySm`
/// medium at white/60 (white when a service needs the viewer), white/6
/// under a press; 36 tall but laid out 24 (`-my-1.5`), so the row it sits in
/// keeps its height.
struct ContinueSyncNote: View {
    let note: HomeMe.SyncNote
    let action: () -> Void

    @Environment(\.dynamicTypeSize) private var typeSize
    @Environment(\.legibilityWeight) private var legibility
    @Environment(\.today) private var today

    var body: some View {
        let need = note.tone == .need
        Button(action: action) {
            HStack(spacing: Spacing.s8) {
                GlyphIcon(glyph: need ? .warning20 : .refresh18, size: 16, textStyle: .subheadline)
                Text(words)
                    .kitFont(.bodySm, weight: .medium)
                    .monospacedDigit()
                    .lineLimit(1)
                    .truncationMode(.tail)
                GlyphIcon(glyph: .chevronRight13, size: 14, textStyle: .subheadline)
            }
            .foregroundStyle(.white.opacity(need ? 1 : 0.6))
            .padding(.horizontal, Spacing.s12)
            .frame(height: 36)
            .contentShape(Capsule())
        }
        .buttonStyle(SyncNoteButtonStyle())
        .padding(.vertical, -6)
        .accessibilityLabel(note.text(in: .current, now: today))
        .accessibilityAddTraits(.isLink)
        .recordsSnapshotFrame("continue-sync")
    }

    /// The parts as one string with their own looks: the line truncates
    /// as one label, as the web's `truncate` span.
    private var words: AttributedString {
        note.parts.attributed(typeSize: typeSize, legibility: legibility, now: today)
    }
}

/// White/6 under a press and the kit's 0.96 (no scale under Reduce Motion).
private struct SyncNoteButtonStyle: ButtonStyle {
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .background {
                Capsule().fill(.white.opacity(configuration.isPressed ? 0.06 : 0))
            }
            .scaleEffect(configuration.isPressed && !reduceMotion ? 0.96 : 1)
            .animation(.easeOut(duration: 0.15), value: configuration.isPressed)
    }
}

/// The note still to come (the web's `SYNC_NOTE_HEAD_GHOST`): the glyph's
/// circle and a 208 pt bar in the note's 36 pt box, laid out 24 as the note.
struct ContinueSyncNoteGhost: View {
    var body: some View {
        HStack(spacing: Spacing.s8) {
            Ghost(shape: Circle())
                .frame(width: 16, height: 16)
            Ghost(shape: Capsule())
                .frame(width: 208, height: 12)
        }
        .padding(.horizontal, Spacing.s12)
        .frame(height: 36)
        .padding(.vertical, -6)
        .accessibilityHidden(true)
    }
}

extension [HomeMe.SyncNote.Part] {
    /// Server parts as one line: strong ones white in 600 at `size`, the
    /// separators quieter, the clock on the device's (the sync note, Home's
    /// first-sync strip)
    func attributed(size: CGFloat = 14, typeSize: DynamicTypeSize, legibility: LegibilityWeight?, now: Date) -> AttributedString {
        var line = AttributedString()
        for part in self {
            var run = AttributedString(part.words(in: .current, now: now))
            switch part.kind {
            case .strong:
                run.foregroundColor = .white
                run.font = Font(KitFont.uiFont(
                    face: .inter,
                    size: size,
                    weight: .semibold,
                    textStyle: .subheadline,
                    typeSize: typeSize,
                    legibility: legibility
                ))
            case .sep:
                run.foregroundColor = .white.opacity(0.4)
            case .text, .clock, .night, .unknown:
                break
            }
            line += run
        }
        return line
    }
}
