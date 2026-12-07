import Core
import SwiftUI

/// One Did you know fact's words (the board's "9 · Feature · Did you know",
/// the web's `FactSlide`; the deck draws its picture): a column 8 apart: the label, the number in numeralXL with its unit 12
/// beside it in title2 on the number's baseline, the sentence in title3 500,
/// the series' meta; at the foot "Open …". Open wide the column is 600 wide,
/// 24 in and 20 down, with "Open …" 24 from the foot; closed and held tall
/// it all stacks, the button last.
struct FactSlide: View {
    let label: String
    let fact: Home.Feature.DidYouKnow.Fact
    /// Room under the button for the dots, closed and held tall.
    let dotsRoom: CGFloat

    @Environment(\.pose) private var pose

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s8) {
            FeatureLabel(title: label, glyph: Home.Feature.Kind.didYouKnow.labelGlyph)
            HStack(alignment: .firstTextBaseline, spacing: Spacing.s12) {
                Text(verbatim: fact.value)
                    .kitFont(.numeralXL)
                    .monospacedDigit()
                Text(verbatim: fact.unit)
                    .kitFont(.title2)
            }
            .foregroundStyle(.white)
            Text(verbatim: fact.text)
                .kitFont(.title3, weight: .medium)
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
        .padding(.top, Spacing.s20)
        .padding(.bottom, Spacing.s24 + dotsRoom)
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
    }

    static let source = "feature-did-you-know"
}
