import Core
import SwiftUI

/// The Binge calculator (Home · every other section, "9 · Feature · Binge
/// calculator (the D ladder)"; the web's `BingeCalculator`): when would I
/// finish it? Open wide the board's card: 24 in, the label and Open on top,
/// then the series, its finish and the switches left (383) and the season
/// ladder right (350), 40 apart, one height. Closed and held tall the web's
/// phone card: 20 × 24 in, head, finish, ladder, switches, then Open across.
/// Every word and date is the server's (`plans`, `words`): the app only
/// picks the plan the switches name, so nothing is worked out here.
struct BingeCard: View {
    let label: String
    let binge: Home.Feature.Binge
    let words: Home.Feature.Binge.Words

    @Environment(\.kitWide) private var isWide
    @Environment(\.leadingPane) private var leadingPane
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var selected = 0
    @State private var perNight: Int
    @State private var nights: String

    init(label: String, binge: Home.Feature.Binge, words: Home.Feature.Binge.Words) {
        self.label = label
        self.binge = binge
        self.words = words
        _perNight = State(initialValue: words.defaults.perNight)
        _nights = State(initialValue: words.defaults.nights)
    }

    var body: some View {
        let choice = binge.choices[selected % binge.choices.count]
        let plans = choice.plans ?? []
        if let plan = plans.first(where: { $0.perNight == perNight && $0.nights == nights }) ?? plans.first {
            Group {
                if isWide {
                    wide(choice, plan: plan, plans: plans)
                } else {
                    stacked(choice, plan: plan, plans: plans)
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(.black.opacity(0.22), in: .rect(cornerRadius: 16))
            .sensoryFeedback(.selection, trigger: selected)
            .padding(.horizontal, Spacing.page)
        }
    }

    static let source = "feature-binge"

    private func wide(_ choice: Home.Feature.Binge.Choice, plan: Home.Feature.Binge.Plan, plans: [Home.Feature.Binge.Plan]) -> some View {
        let wideLeading = leadingPane.map { max(0, $0 - Spacing.cardPadLarge) } ?? 383
        return VStack(alignment: .leading, spacing: Spacing.s16) {
            HStack(spacing: Spacing.s16) {
                // The web's hourglass has no Glyph yet: the label stands alone.
                FeatureLabel(title: label, glyph: Home.Feature.Kind.binge.labelGlyph)
                Spacer(minLength: 0)
                FeatureOpenButton(show: choice.show, source: Self.source, words: choice.open)
            }
            HStack(alignment: .top, spacing: Spacing.foldGap) {
                VStack(alignment: .leading, spacing: Spacing.s8) {
                    head(choice)
                    BingeHero(words: words, plan: plan)
                        .padding(.top, Spacing.s8)
                    controls(plans)
                        .padding(.top, Spacing.s8)
                }
                .frame(width: wideLeading, alignment: .leading)
                BingeLadder(ladder: plan.ladder, tonight: words.tonight)
                    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .top)
            }
            .fixedSize(horizontal: false, vertical: true)
        }
        .padding(Spacing.cardPadLarge)
    }

    private func stacked(_ choice: Home.Feature.Binge.Choice, plan: Home.Feature.Binge.Plan, plans: [Home.Feature.Binge.Plan]) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            VStack(alignment: .leading, spacing: Spacing.s16) {
                FeatureLabel(title: label, glyph: Home.Feature.Kind.binge.labelGlyph)
                head(choice)
            }
            BingeHero(words: words, plan: plan)
                .padding(.top, Spacing.s32)
            BingeLadder(ladder: plan.ladder, tonight: words.tonight)
                .padding(.top, Spacing.s24)
            controls(plans)
                .padding(.top, Spacing.s32)
            // Across the card at 44, as the web's phone Binge.
            FeatureOpenButton(show: choice.show, source: Self.source, words: choice.open, fill: true)
                .padding(.top, Spacing.s24)
        }
        .padding(.horizontal, Spacing.s20)
        .padding(.vertical, Spacing.s24)
    }

    private func head(_ choice: Home.Feature.Binge.Choice) -> some View {
        let next = binge.choices.count > 1 ? binge.choices[(selected + 1) % binge.choices.count] : nil
        return BingeHead(choice: choice, next: next, another: words.another) {
            withAnimation(reduceMotion ? nil : .easeOut(duration: 0.25)) { selected = (selected + 1) % binge.choices.count }
        }
    }

    private func controls(_ plans: [Home.Feature.Binge.Plan]) -> some View {
        BingeControls(words: words, plans: plans, perNight: $perNight, nights: $nights)
    }
}
