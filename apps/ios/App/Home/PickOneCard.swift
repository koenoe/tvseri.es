import Core
import SwiftUI

/// "Can't decide? Let us pick" (the web's `PickCard` + `pick/layout.ts`):
/// no visible header, one dark card (`bg-black/25`, `rounded-16`).
/// - **From `1280 pt` wide (`xl:` on web):** horizontal layout with the fanned
///   deck centred in the flexible left column and `PickResult` in a `300 pt`
///   column `48 pt` beside it (`padding: 32 vertical, 40 horizontal`), matching
///   web's `PICK_BODY`.
/// - **Closed, held tall, & open wide on iPhone Duo (`< 1280 pt`):** stacked
///   hero composition (`PICK_PANEL`), fan spread 0.55 / 0.90 / 1.0 and scale up
///   to 0.64 / 0.80 / 1.0, centred `PickResult` `24 pt` underneath without the
///   extra `why` line (`RESULT_WHY = 'max-xl:hidden'`).
struct PickOneCard: View {
    let items: [Home.Tile]

    @Environment(\.pose) private var pose
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var pick = 0
    @State private var pickedSeriesID: Int?
    @State private var phase = PickPhase.rest
    @State private var seed = 1
    @State private var width: CGFloat = 0

    private static let wideResultWidth: CGFloat = 300
    /// Matches web's `xl:` (`1280px`) breakpoint where Pick One switches from stacked to horizontal.
    private static let horizontalThreshold: CGFloat = 1280

    var body: some View {
        if !items.isEmpty {
            let safePick = pickedSeriesID.flatMap { id in items.firstIndex { $0.id == id } } ?? (pick % items.count)
            let tile = items[safePick]
            let roll: (() -> Void)? = items.count > 1 ? { rollAgain() } : nil
            let horizontal = width >= Self.horizontalThreshold
            let layout = horizontal
                ? AnyLayout(HStackLayout(alignment: .center, spacing: Spacing.s48))
                : AnyLayout(VStackLayout(spacing: Spacing.s24))
            let horizontalPadding: CGFloat = horizontal ? Spacing.s40 : (pose == .wide ? Spacing.s32 : Spacing.s16)
            let bottomPadding: CGFloat = (horizontal || pose == .wide) ? Spacing.s32 : Spacing.s24

            layout {
                deck(pick: safePick, horizontal: horizontal)
                PickResult(tile: tile, stacked: !horizontal, roll: roll)
                    .frame(width: horizontal ? Self.wideResultWidth : nil, alignment: horizontal ? .leading : .center)
            }
            .padding(.horizontal, horizontalPadding)
            .padding(.top, horizontal ? Spacing.s32 : Spacing.s24)
            .padding(.bottom, bottomPadding)
            .frame(maxWidth: .infinity, minHeight: horizontal ? 360 : nil, alignment: .center)
            .background(.black.opacity(0.25), in: .rect(cornerRadius: 16))
            // Outer fanned cards clip cleanly to the card's rounded bounds.
            .clipShape(.rect(cornerRadius: 16))
            .sensoryFeedback(.impact(flexibility: .rigid, intensity: 0.7), trigger: seed)
            .onGeometryChange(for: CGFloat.self) { $0.size.width } action: { width = $0 }
        }
    }

    private func deck(pick safePick: Int, horizontal: Bool) -> some View {
        let fanSpread: CGFloat = switch pose {
        case .closed: 0.55
        case .tall: 0.90
        case .wide: 1.0
        }
        let naturalWidth = PickDeck.unscaledWidth(for: fanSpread)
        let fallbackWidth: CGFloat = switch pose {
        case .closed: 370
        case .tall: 620
        case .wide: 920
        }
        let measuredWidth = width > 0 ? width : fallbackWidth
        let sidePadding: CGFloat = pose == .wide ? Spacing.s32 : Spacing.s16
        let availableWidth: CGFloat = if horizontal {
            max(280, measuredWidth - Self.wideResultWidth - Spacing.s48 - Spacing.s40 * 2)
        } else {
            max(240, measuredWidth - sidePadding * 2)
        }
        let capScale: CGFloat = switch pose {
        case .closed: 0.64
        case .tall: 0.80
        case .wide: 1.0
        }
        let scale = min(capScale, availableWidth / naturalWidth)
        let height = PickDeck.baseHeight * scale
        return Color.clear
            .frame(maxWidth: .infinity)
            .frame(height: height)
            .overlay {
                PickDeck(items: items, pick: safePick, phase: phase, seed: seed, fanSpread: fanSpread)
                    .scaleEffect(scale)
            }
    }

    /// One roll at a time: a press mid-roll is ignored, so the cards never jump.
    private func rollAgain() {
        guard phase == .rest, items.count > 1 else { return }
        let currentIndex = pickedSeriesID.flatMap { id in items.firstIndex { $0.id == id } } ?? (pick % items.count)
        let next = PickDeckPose.next(after: currentIndex, count: items.count, random: Double.random(in: 0..<1))
        let nextID = items[next].id
        if reduceMotion {
            withAnimation(.easeOut(duration: 0.3)) {
                pick = next
                pickedSeriesID = nextID
            }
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
