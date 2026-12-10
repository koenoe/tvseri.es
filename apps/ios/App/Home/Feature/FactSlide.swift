import Core
import SwiftUI

/// One Did you know fact's words (the board's "9 · Feature · Did you know",
/// the web's `FactSlide`; the deck draws its picture): a column 8 apart: the label, the number at the web's 80/68 (112/92
/// open wide, 800, −0.05em) with its unit 12 beside it in title2 on the
/// number's baseline, the sentence at 18/26 500 (22/30 open wide),
/// the series' meta; at the foot "Open …". Open wide the column is 600 wide,
/// 24 in and 20 down, with "Open …" 24 from the foot; closed and held tall
/// it all stacks, the button last.
struct FactSlide: View {
    let fact: Home.Feature.DidYouKnow.Fact
    /// Room under the button for the dots, closed and held tall.
    let dotsRoom: CGFloat

    @Environment(\.pose) private var pose
    @Environment(\.kitWide) private var wide

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s8) {
            HStack(alignment: .firstTextBaseline, spacing: Spacing.s12) {
                // `FACT_NUMBER`.
                Text(verbatim: fact.value)
                    .kitFont(.numeralXL, weight: .heavy, size: wide ? 112 : 80, lineHeight: wide ? 92 : 68, tracking: -0.05)
                    .monospacedDigit()
                Text(verbatim: fact.unit)
                    .kitFont(.title2)
            }
            .foregroundStyle(.white)
            // `FACT_SENTENCE`.
            Text(verbatim: fact.text)
                .kitFont(.title3, weight: .medium, size: wide ? 22 : 18, lineHeight: wide ? 30 : 26, tracking: -0.01)
                .foregroundStyle(.white)
                .fixedSize(horizontal: false, vertical: true)
            MetaRow(items: fact.show.metaItems)
            if pose == .wide {
                Spacer(minLength: Spacing.s24)
            }
            FeatureOpenButton(show: fact.show, source: Self.source, words: fact.open, size: .sm)
                .padding(.top, pose == .wide ? 0 : Spacing.s16)
        }
        .frame(maxWidth: pose == .wide ? 600 : .infinity, maxHeight: .infinity, alignment: .topLeading)
        .padding(.horizontal, Spacing.s24)
        .padding(.bottom, Spacing.s24 + dotsRoom)
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
    }

    static let source = "feature-did-you-know"
}
