import SwiftUI

/// A card's setup steps (the web's `NumberedSteps`): a number in a white/10
/// circle beside each line, the lines in the server's words. A service's
/// Connect steps and Plex's setup and wait steps. The app's Inter has its
/// own "→", so no `ArrowText` (the web's subset lacks it).
struct NumberedSteps: View {
    let lines: [String]

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s12) {
            ForEach(Array(lines.enumerated()), id: \.offset) { index, line in
                HStack(alignment: .firstTextBaseline, spacing: Spacing.s12) {
                    Text(verbatim: "\(index + 1)")
                        .kitFont(.caption)
                        .monospacedDigit()
                        .foregroundStyle(.white)
                        .frame(width: 24, height: 24)
                        .background(.white.opacity(0.1), in: .circle)
                        .alignmentGuide(.firstTextBaseline) { $0[.bottom] - 7 }
                    Text(verbatim: line)
                        .kitFont(.bodySm)
                        .foregroundStyle(.white.opacity(0.8))
                        .fixedSize(horizontal: false, vertical: true)
                }
                .accessibilityElement(children: .combine)
            }
        }
    }
}
