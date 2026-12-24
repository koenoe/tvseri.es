import Core
import SwiftUI

/// "Can't decide? Let us pick" (the web's `PickCard` + `pick/layout.ts`):
/// no visible header, one dark card (`bg-black/25`, `rounded-16`), the web's
/// stacked one (`PICK_PANEL`) in every pose: the fan, spread 0.55 / 0.90 / 1.0
/// and scaled up to 0.64 / 0.80 / 1.0, and `PickResult` 24 under it.
struct PickOneCard: View {
    let items: [Home.Tile]

    @Environment(\.pose) private var pose
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    /// The pick's place, kept for when its series leaves the answer (it was
    /// put on the watchlist): the deck stays where it is
    @State private var pick = 0
    @State private var pickedSeriesID: Int?
    @State private var phase = PickPhase.rest
    @State private var seed = 1
    @State private var width: CGFloat = 0

    /// With `items`, the card in front
    private var index: Int {
        pickedSeriesID.flatMap { id in items.firstIndex { $0.id == id } } ?? (pick % items.count)
    }

    var body: some View {
        if !items.isEmpty {
            VStack(spacing: Spacing.s24) {
                deck
                PickResult(tile: items[index], roll: items.count > 1 ? { rollAgain() } : nil)
            }
            .padding(.horizontal, sidePadding)
            .padding(.top, Spacing.s24)
            .padding(.bottom, pose == .wide ? Spacing.s32 : Spacing.s24)
            .frame(maxWidth: .infinity)
            .background(.black.opacity(0.25), in: .rect(cornerRadius: 16))
            // Outer fanned cards clip cleanly to the card's rounded bounds.
            .clipShape(.rect(cornerRadius: 16))
            .sensoryFeedback(.impact(flexibility: .rigid, intensity: 0.7), trigger: seed)
            .onGeometryChange(for: CGFloat.self) { $0.size.width } action: { width = $0 }
        }
    }

    private var sidePadding: CGFloat { pose == .wide ? Spacing.s32 : Spacing.s16 }

    private var deck: some View {
        // `unmeasured`: the card's width until it's known
        let (fanSpread, unmeasured, capScale): (CGFloat, CGFloat, CGFloat) = switch pose {
        case .closed: (0.55, 370, 0.64)
        case .tall: (0.90, 620, 0.80)
        case .wide: (1.0, 920, 1.0)
        }
        let available = max(240, (width > 0 ? width : unmeasured) - sidePadding * 2)
        let scale = min(capScale, available / PickDeck.unscaledWidth(for: fanSpread))
        return Color.clear
            .frame(maxWidth: .infinity)
            .frame(height: PickDeck.baseHeight * scale)
            .overlay {
                PickDeck(items: items, pick: index, phase: phase, seed: seed, fanSpread: fanSpread)
                    .scaleEffect(scale)
            }
    }

    /// One roll at a time: a press mid-roll is ignored, so the cards never jump.
    private func rollAgain() {
        guard phase == .rest, items.count > 1 else { return }
        let next = PickDeckPose.next(after: index, count: items.count, random: Double.random(in: 0..<1))
        let nextID = items[next].id
        if reduceMotion {
            seed += 1
            pick = next
            pickedSeriesID = nextID
            return
        }
        seed += 1
        withAnimation(.timingCurve(0.4, 0, 0.2, 1, duration: 0.34)) {
            phase = .shuffle
        } completion: {
            withAnimation(.timingCurve(0.34, 1.36, 0.64, 1, duration: 0.72)) {
                pick = next
                pickedSeriesID = nextID
                phase = .settle
            } completion: {
                phase = .rest
            }
        }
    }
}
