import Core
import SwiftUI

/// When it's done (the board's column, the web's `BingeHero`): "All done"
/// in meta white/60, the finish day in numeral, which rolls to the next
/// when a switch changes it (Reduce Motion: it just changes), a far
/// finish in words when the server gives one, and the night's line in
/// meta white/60 with " · " between its parts. Open wide 8 apart, as the
/// board's column; on a phone the web's 4 and 6.
struct BingeHero: View {
    let words: Home.Feature.Binge.Words
    let plan: Home.Feature.Binge.Plan

    @Environment(\.pose) private var pose
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    var body: some View {
        let wide = pose == .wide
        VStack(alignment: .leading, spacing: 0) {
            Text(verbatim: words.done)
                .kitFont(.meta)
                .foregroundStyle(.white.opacity(0.6))
            Text(verbatim: plan.finish)
                .kitFont(.numeralXL)
                .monospacedDigit()
                .foregroundStyle(.white)
                .lineLimit(1)
                .minimumScaleFactor(0.8)
                .contentTransition(reduceMotion ? .identity : .numericText())
                .animation(reduceMotion ? nil : .snappy, value: plan.finish)
                .padding(.top, wide ? Spacing.s8 : Spacing.s4)
                .accessibilityAddTraits(.updatesFrequently)
            if let far = plan.fromTonight, !far.isEmpty {
                Text(verbatim: far)
                    .kitFont(.tileTitle)
                    .foregroundStyle(.white.opacity(0.8))
                    .padding(.top, Spacing.s4)
            }
            Text(verbatim: plan.line.joined(separator: " · "))
                .kitFont(.meta)
                .monospacedDigit()
                .foregroundStyle(.white.opacity(0.6))
                .padding(.top, wide ? Spacing.s8 : Spacing.s6)
        }
    }
}
