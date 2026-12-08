import Core
import SwiftUI

/// Versus (the web's `VersusDeck` + `versus/layout.ts`): two similar series
/// face to face. Tapping a poster picks it (the other dims, the hint gives way
/// to Open and Watchlist); tapping it again clears, tapping the other switches.
/// Open wide (`isWide`): two 150 pt posters left and right with the heading,
/// comparison table, hint/actions, and "Another pair" centred in the middle
/// column between them (`VERSUS_CARD`). Closed & held tall: heading on top,
/// posters face to face, rows, result, and "Another pair" stacked below.
struct VersusCard: View {
    let versus: Home.Toy.Versus
    let label: String

    @Environment(\.kitWide) private var isWide
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var shown = 0
    @State private var chosen: VersusSide?
    @State private var tapTick = 0

    var body: some View {
        if let pair = versus.pairs.isEmpty ? nil : versus.pairs[shown % versus.pairs.count] {
            Group {
                if isWide {
                    wide(pair)
                } else {
                    stacked(pair)
                }
            }
            .frame(maxWidth: .infinity)
            .background(.black.opacity(0.25), in: .rect(cornerRadius: 16))
            .clipShape(.rect(cornerRadius: 16))
            .padding(.horizontal, Spacing.page)
            .accessibilityElement(children: .contain)
            .accessibilityLabel(label)
            .sensoryFeedback(.selection, trigger: tapTick)
        }
    }

    private func wide(_ pair: Home.Toy.Versus.Pair) -> some View {
        HStack(alignment: .center, spacing: 36) {
            poster(pair.left, side: .left)
            VStack(spacing: 0) {
                heading
                    .padding(.bottom, Spacing.s12)
                VersusRows(pair: pair, rowHeight: 34, labelWidth: 130)
                result(pair)
                if versus.pairs.count > 1 {
                    another
                        .padding(.top, Spacing.s12)
                }
            }
            .frame(maxWidth: .infinity)
            poster(pair.right, side: .right)
        }
        .padding(.horizontal, Spacing.s40)
        .padding(.top, Spacing.s24)
        .padding(.bottom, 26)
    }

    private func stacked(_ pair: Home.Toy.Versus.Pair) -> some View {
        VStack(spacing: 0) {
            heading
            HStack(alignment: .top, spacing: Spacing.s16) {
                poster(pair.left, side: .left)
                poster(pair.right, side: .right)
            }
            .padding(.top, Spacing.s16)
            VersusRows(pair: pair, rowHeight: 34, labelWidth: 96)
                .padding(.top, Spacing.s16)
            result(pair)
            if versus.pairs.count > 1 {
                another
                    .padding(.top, Spacing.s12)
            }
        }
        .padding(Spacing.s16)
    }

    private var heading: some View {
        HStack(spacing: Spacing.s8) {
            GlyphIcon(glyph: .swap16, size: 15, textStyle: .footnote)
                .accessibilityHidden(true)
            Text(verbatim: versus.line)
                .kitFont(.meta, weight: .semibold)
                .accessibilityAddTraits(.isHeader)
        }
        .foregroundStyle(.white.opacity(0.85))
        .multilineTextAlignment(.center)
    }

    private func poster(_ side: Home.Toy.Versus.Side, side which: VersusSide) -> some View {
        VersusPoster(side: side, state: chosen == nil ? .idle : chosen == which ? .chosen : .out) {
            chosen = chosen == which ? nil : which
            tapTick += 1
        }
        .frame(width: isWide ? 150 : nil)
        .frame(maxWidth: isWide ? nil : 150)
    }

    private func result(_ pair: Home.Toy.Versus.Pair) -> some View {
        VersusResult(hint: versus.hint, chosen: chosen.map { $0 == .left ? pair.left : pair.right })
    }

    @ViewBuilder private var another: some View {
        if versus.pairs.count > 1 {
            ToyCapsule(title: versus.another ?? ToyWords.anotherPair, icon: .shuffle16) {
                withAnimation(reduceMotion ? nil : .easeOut(duration: 0.3)) {
                    shown = (shown + 1) % versus.pairs.count
                    chosen = nil
                }
                tapTick += 1
            }
        }
    }
}

/// Which poster of the pair.
enum VersusSide {
    case left, right
}
