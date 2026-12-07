import Core
import SwiftUI

/// "Can't decide? Let us pick" (Home · every other section, Pick one; the
/// web's `PickCard`): no header, one dark card (black/22, r16). Open wide
/// the board's card: 24 in, the fanned deck left and the result 64 beside
/// it, centred. Closed and held tall the web's phone card (16 × 24 in): the
/// deck drawn smaller to fit, the result centred 24 under it. Roll again
/// gathers the posters into a pile and springs them back round another
/// pick (`usePickRoll`); with Reduce Motion the pick just crossfades. The
/// cards are the server's; one card has no Roll again.
struct PickOneCard: View {
    let items: [Home.Tile]

    @Environment(\.pose) private var pose
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var pick = 0
    @State private var phase = PickPhase.rest
    @State private var seed = 1
    @State private var width: CGFloat = 0

    var body: some View {
        if items.indices.contains(pick) {
            let tile = items[pick]
            let roll: (() -> Void)? = items.count > 1 ? { rollAgain() } : nil
            Group {
                if pose == .wide {
                    HStack(alignment: .center, spacing: Spacing.s64) {
                        deck
                        PickResult(tile: tile, stacked: false, roll: roll)
                    }
                    .padding(Spacing.cardPadLarge)
                } else {
                    VStack(spacing: Spacing.s24) {
                        deck
                        PickResult(tile: tile, stacked: true, roll: roll)
                    }
                    .padding(.horizontal, Spacing.cardPad)
                    .padding(.vertical, Spacing.cardPadLarge)
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(.black.opacity(0.22), in: .rect(cornerRadius: 16))
            // The fan's outer posters run past the card and are cut by it.
            .clipShape(.rect(cornerRadius: 16))
            .onGeometryChange(for: CGFloat.self) { $0.size.width } action: { width = $0 }
        }
    }

    /// The board's 375 × 236 deck; closed and tall scaled down to the card's
    /// inner width when it's narrower (the web draws its fan smaller on a
    /// phone, `DECK_BOX`). Held in an overlay, so the fixed-width deck never
    /// widens the card it's measured from (it pushed the page 44 pt left
    /// closed).
    private var deck: some View {
        let inner = width - Spacing.cardPad * 2
        let scale = pose == .wide || width == 0 ? 1 : min(1, inner / PickDeck.size.width)
        return Color.clear
            .frame(width: pose == .wide ? PickDeck.size.width : nil, height: PickDeck.size.height * scale)
            .frame(maxWidth: pose == .wide ? nil : .infinity)
            .overlay {
                PickDeck(items: items, pick: pick, phase: phase, seed: seed)
                    .scaleEffect(scale)
            }
    }

    /// One roll at a time: a press mid-roll is ignored, so the cards never jump.
    private func rollAgain() {
        guard phase == .rest, items.count > 1 else { return }
        let next = PickDeckPose.next(after: pick, count: items.count, random: Double.random(in: 0..<1))
        if reduceMotion {
            withAnimation(.easeOut(duration: 0.3)) { pick = next }
            return
        }
        seed += 1
        withAnimation(.timingCurve(0.4, 0, 0.2, 1, duration: 0.34)) { phase = .shuffle }
        Task { @MainActor in
            try? await Task.sleep(for: .milliseconds(360))
            withAnimation(.timingCurve(0.34, 1.36, 0.64, 1, duration: 0.72)) {
                pick = next
                phase = .settle
            }
            try? await Task.sleep(for: .milliseconds(760))
            phase = .rest
        }
    }
}
