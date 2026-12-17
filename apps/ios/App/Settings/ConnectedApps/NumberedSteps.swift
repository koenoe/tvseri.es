import SwiftUI

/// Plex's setup steps (spec §1.7): a number in a 22 white/12 circle beside
/// each `meta` line, the lines in the server's words. The app's Inter has
/// its own "→", so no `ArrowText` (the web's subset lacks it).
struct NumberedSteps: View {
    let lines: [String]

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s6) {
            ForEach(Array(lines.enumerated()), id: \.offset) { index, line in
                HStack(alignment: .top, spacing: 10) { // the board's 10
                    Text(verbatim: "\(index + 1)")
                        .kitFont(.caption, weight: .semibold)
                        .monospacedDigit()
                        .foregroundStyle(.white)
                        .frame(width: 22, height: 22)
                        .background(.white.opacity(0.12), in: .circle)
                        .padding(.top, -1)
                    Text(verbatim: line)
                        .kitFont(.meta)
                        .foregroundStyle(.white.opacity(0.85))
                        .fixedSize(horizontal: false, vertical: true)
                }
                .accessibilityElement(children: .combine)
            }
        }
    }
}
