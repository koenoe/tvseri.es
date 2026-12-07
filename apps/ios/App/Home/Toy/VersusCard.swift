import Core
import SwiftUI

/// Versus (Home · every other section, "10 · Toy · Versus"; the web's
/// `VersusDeck`): two similar series face to face. Tapping a poster picks
/// it (the other dims, the hint gives way to Open and Watchlist); tapping it
/// again clears, tapping the other switches. Another pair steps through the
/// day's deck. Open wide the board: the line and Another pair on top, the
/// posters either side of the rows. Closed and held tall the web's phone
/// card: the line, the posters face to face, the rows, the result, Another
/// pair under them.
struct VersusCard: View {
    let versus: Home.Toy.Versus
    let label: String

    @Environment(\.kitWide) private var isWide
    @State private var shown = 0
    @State private var chosen: VersusSide?

    var body: some View {
        if let pair = versus.pairs.isEmpty ? nil : versus.pairs[shown % versus.pairs.count] {
            ToyPanel {
                if isWide {
                    wide(pair)
                } else {
                    stacked(pair)
                }
            }
            .accessibilityElement(children: .contain)
            .accessibilityLabel(label)
        }
    }

    private func wide(_ pair: Home.Toy.Versus.Pair) -> some View {
        VStack(alignment: .leading, spacing: Spacing.s24) {
            HStack(spacing: Spacing.s12) {
                GlyphIcon(glyph: .swap16, textStyle: .title2)
                    .accessibilityHidden(true)
                    .foregroundStyle(.white)
                Text(verbatim: versus.line)
                    .kitFont(.title2)
                    .foregroundStyle(.white)
                    .accessibilityAddTraits(.isHeader)
                Spacer(minLength: Spacing.s16)
                another
            }
            HStack(alignment: .top, spacing: Spacing.s32) {
                poster(pair.left, side: .left)
                VStack(spacing: Spacing.s16) {
                    VersusRows(pair: pair, rowHeight: 44)
                    result(pair)
                }
                .frame(minWidth: 240, maxWidth: 320)
                .padding(.top, Spacing.s32)
                poster(pair.right, side: .right)
            }
            .frame(maxWidth: .infinity)
        }
    }

    private func stacked(_ pair: Home.Toy.Versus.Pair) -> some View {
        VStack(spacing: Spacing.s16) {
            HStack(spacing: Spacing.s8) {
                GlyphIcon(glyph: .swap16, textStyle: .footnote)
                    .accessibilityHidden(true)
                Text(verbatim: versus.line)
                    .kitFont(.meta, weight: .semibold)
                    .accessibilityAddTraits(.isHeader)
            }
            .foregroundStyle(.white.opacity(0.8))
            .multilineTextAlignment(.center)
            HStack(alignment: .top, spacing: Spacing.s16) {
                poster(pair.left, side: .left)
                poster(pair.right, side: .right)
            }
            VersusRows(pair: pair, rowHeight: 44)
            result(pair)
            if versus.pairs.count > 1 {
                another
            }
        }
        .frame(maxWidth: .infinity)
    }

    private func poster(_ side: Home.Toy.Versus.Side, side which: VersusSide) -> some View {
        VersusPoster(side: side, state: chosen == nil ? .idle : chosen == which ? .chosen : .out) {
            chosen = chosen == which ? nil : which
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
                withAnimation(.easeOut(duration: 0.3)) {
                    shown = (shown + 1) % versus.pairs.count
                    chosen = nil
                }
            }
        }
    }
}

/// Which poster of the pair.
enum VersusSide {
    case left, right
}
