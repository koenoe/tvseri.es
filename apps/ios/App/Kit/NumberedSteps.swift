import SwiftUI

/// Steps in order (the web's `NumberedSteps`): the number in a 24 pt
/// white/10 circle, and the line beside it in meta white/80, its first line
/// on the circle's own.
struct NumberedSteps: View {
    let lines: [String]

    /// The circle, growing with its number
    @ScaledMetric(relativeTo: .caption) private var circle = 24.0

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s12) {
            ForEach(lines.enumerated(), id: \.offset) { index, line in
                HStack(alignment: .top, spacing: Spacing.s12) {
                    Text(verbatim: "\(index + 1)")
                        .kitFont(.caption)
                        .monospacedDigit()
                        .foregroundStyle(.ghostless(.white.opacity(0.8)))
                        .frame(width: circle, height: circle)
                        .background(.white.opacity(0.1), in: .circle)
                        .accessibilityLabel(Text(verbatim: "\(index + 1)."))
                    Text(verbatim: line)
                        .kitFont(.meta)
                        .foregroundStyle(.white.opacity(0.8))
                        .padding(.top, Spacing.s2)
                        .fixedSize(horizontal: false, vertical: true)
                }
            }
        }
    }
}
