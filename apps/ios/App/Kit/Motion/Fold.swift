import SwiftUI

/// The web's fold (`components/motion/fold.ts`), for a part that leaves the
/// flow: its timings, and `FoldAway`, the leave that uses them.
enum Fold {
    /// `SHEET_EASE`, cubic-bezier(0.32, 0.72, 0, 1) (`ease.ts`).
    static func sheetEase(_ duration: Double) -> Animation {
        .timingCurve(0.32, 0.72, 0, 1, duration: duration)
    }

    /// The part fades and lifts (`leaveFold`: opacity and y over 120 ms).
    static let fade = Animation.easeOut(duration: 0.12)
    /// Then the gap it leaves shuts (`FOLD_SHUT_TIMING.height`).
    static let shut = sheetEase(0.24)
    /// Asked back, the gap opens (`FOLD_OPEN_TIMING.height`)…
    static let open = sheetEase(0.32)
    /// …then the part fades in (`FOLD_OPEN_TIMING.opacity`).
    static let appear = Animation.easeOut(duration: 0.2)
    /// `leaveFold`'s `y: -4`.
    static let lift: CGFloat = -4
}

/// A part that folds out of the flow when `shown` turns false, as the web's
/// `leaveFold`: it fades and lifts 4 pt in place (a transform, so nothing
/// relays out and its glass isn't redrawn), then it leaves the layout and
/// the gap shuts, so what's next to it glides into place. The part is
/// invisible by then, so nothing is clipped or squashed, whichever side of
/// the gap stays put. Asked back while it fades, it fades back; while the
/// gap shuts, the gap opens again and then it fades in. It takes no touch
/// and is hidden from VoiceOver from the moment it starts to leave. Reduce
/// Motion: it fades without the lift and the gap snaps.
///
/// The parent keeps it in the tree until `onGone`; `onShut` runs inside
/// the gap's transaction, so whatever the parent changes there (a row that
/// takes the part's place) moves with the gap.
struct FoldAway<Content: View>: View {
    let shown: Bool
    var onShut: () -> Void = {}
    var onGone: () -> Void = {}
    @ViewBuilder let content: Content

    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var stage: Stage
    /// Each leave or return; a completion from an earlier one does nothing.
    @State private var run = 0

    private enum Stage {
        /// In the flow, visible.
        case shown
        /// In the flow, faded out (leaving, or back before it fades in).
        case faded
        /// Out of the flow.
        case shut
    }

    init(
        shown: Bool,
        onShut: @escaping () -> Void = {},
        onGone: @escaping () -> Void = {},
        @ViewBuilder content: () -> Content
    ) {
        self.shown = shown
        self.onShut = onShut
        self.onGone = onGone
        self.content = content()
        _stage = State(initialValue: shown ? .shown : .shut)
    }

    var body: some View {
        let visible = shown && stage == .shown
        let lift = stage == .faded && !reduceMotion ? Fold.lift : 0
        VStack(spacing: 0) {
            if stage != .shut {
                content
                    // One layer fades, so the card's shadow never shows
                    // through its own glass mid-fade.
                    .compositingGroup()
                    .opacity(stage == .shown ? 1 : 0)
                    // A visual effect, so the glass inside doesn't see it
                    // move and stays as drawn.
                    .visualEffect { view, _ in view.offset(y: lift) }
                    .allowsHitTesting(visible)
                    .accessibilityHidden(!visible)
                    .transition(.identity)
            }
        }
        .onChange(of: shown) { _, now in
            if now {
                comeBack()
            } else {
                leave()
            }
        }
    }

    private func leave() {
        run += 1
        let current = run
        withAnimation(Fold.fade) {
            stage = .faded
        } completion: {
            guard run == current else { return }
            guard !reduceMotion else {
                stage = .shut
                onShut()
                onGone()
                return
            }
            withAnimation(Fold.shut) {
                stage = .shut
                onShut()
            } completion: {
                guard run == current else { return }
                onGone()
            }
        }
    }

    private func comeBack() {
        run += 1
        let current = run
        guard stage == .shut else {
            withAnimation(Fold.appear) { stage = .shown }
            return
        }
        guard !reduceMotion else {
            // The gap snaps open; the fade waits for that frame.
            stage = .faded
            Task { @MainActor in
                guard run == current else { return }
                withAnimation(Fold.appear) { stage = .shown }
            }
            return
        }
        withAnimation(Fold.open) {
            stage = .faded
        } completion: {
            guard run == current else { return }
            withAnimation(Fold.appear) { stage = .shown }
        }
    }
}
