import Core
import SwiftUI

/// The series being planned (the board's head row, the web's `BingeHead`):
/// the 40 pt poster (r6), the title in tileTitle and its size in meta
/// white/60, 12 apart, and, when the day has more than one, Another series
/// as a 44 pt bordered circle that steps to the next and wraps. Not a link:
/// the card's Open opens it. The series crossfades as a whole.
struct BingeHead: View {
    let choice: Home.Feature.Binge.Choice
    /// The series Another series goes to; nil with one.
    let next: Home.Feature.Binge.Choice?
    let another: String
    let onNext: () -> Void

    var body: some View {
        HStack(spacing: Spacing.s12) {
            HStack(spacing: Spacing.s12) {
                Picture(choice.show.poster, .poster, radius: 6, title: choice.show.title)
                    .frame(width: Spacing.s40)
                VStack(alignment: .leading, spacing: 0) {
                    // `BINGE_SHOW_TITLE`: 15/22 600.
                    Text(verbatim: choice.show.title)
                        .kitFont(.tileTitle, size: 15, lineHeight: 22)
                        .foregroundStyle(.white)
                        .lineLimit(1)
                    Text(verbatim: choice.facts)
                        .kitFont(.meta)
                        .monospacedDigit()
                        .foregroundStyle(.white.opacity(0.6))
                        .lineLimit(1)
                }
                .frame(maxWidth: .infinity, alignment: .leading)
            }
            .id(choice.show.id)
            .transition(.opacity)
            .accessibilityElement(children: .combine)
            if let next {
                Button(action: onNext) {
                    // The web's refresh has no Glyph yet: its symbol, at the board's 18.
                    GlyphIcon(glyph: .refresh18)
                        .foregroundStyle(.white.opacity(0.8))
                        .frame(width: 44, height: 44)
                        .background(.white.opacity(0.08), in: .circle)
                        .overlay(Circle().strokeBorder(.white.opacity(0.16), lineWidth: 1))
                        .contentShape(.circle)
                }
                .buttonStyle(BingeNextButtonStyle())
                .accessibilityLabel(Text(verbatim: "\(another): \(next.show.title)"))
            }
        }
    }
}

private struct BingeNextButtonStyle: ButtonStyle {
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .opacity(configuration.isPressed ? 0.72 : 1)
            .scaleEffect(configuration.isPressed && !reduceMotion ? 0.94 : 1)
            .animation(.snappy(duration: 0.14), value: configuration.isPressed)
    }
}
