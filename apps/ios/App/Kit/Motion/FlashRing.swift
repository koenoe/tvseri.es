import SwiftUI

/// The app's "look here" (the web's `FlashRing`): one brief white ring
/// just outside a shape that fades as it grows, never looped. It answers a
/// state change (a card that opened because it needs the member, a first
/// sync landing), never an arrival. Reduce Motion: none.
struct FlashRing<S: InsettableShape>: View {
    let shape: S
    /// Before it shows, unseen meanwhile
    var delay: Duration = .zero
    /// How far it grows: a button's 1.08, a whole card's 1.02
    var grow: CGFloat = 1.08
    var onDone: () -> Void = {}

    @State private var started = false

    var body: some View {
        ZStack {
            if started {
                Ring(shape: shape, grow: grow, onDone: onDone)
            }
        }
        .allowsHitTesting(false)
        .accessibilityHidden(true)
        .task {
            try? await Task.sleep(for: delay)
            guard !Task.isCancelled else { return }
            started = true
        }
    }

    /// Drawn once at its start (white at 0.9, its own size), then grown
    /// and faded: the web's `FLASH_TIMING`, a gentle fade and a spring with
    /// no bounce, both 0.6 s
    private struct Ring: View {
        let shape: S
        let grow: CGFloat
        let onDone: () -> Void

        @State private var grown = false
        @State private var faded = false

        var body: some View {
            shape
                // 2 pt of white outside the box, as the web's `ring-2`
                .inset(by: -1)
                .stroke(.white, lineWidth: 2)
                .scaleEffect(grown ? grow : 1)
                .opacity(faded ? 0 : 0.9)
                .onAppear {
                    #if DEBUG
                    LayoutProbe.hit(.flashRing)
                    #endif
                    withAnimation(.spring(duration: 0.6, bounce: 0)) { grown = true }
                    withAnimation(.easeOut(duration: 0.6)) { faded = true } completion: { onDone() }
                }
        }
    }
}

extension View {
    /// One `FlashRing` round this view's `shape` when `due` turns true, 200
    /// ms later by default (the calendar's Today ring after a fold ends);
    /// `onDone` once it has played, so the caller never plays it again.
    /// Reduce Motion: no ring, `onDone` at once.
    func flashOnce(when due: Bool, in shape: some InsettableShape, delay: Duration = .milliseconds(200), onDone: @escaping () -> Void = {}) -> some View {
        modifier(FlashOnce(due: due, shape: shape, delay: delay, onDone: onDone))
    }
}

private struct FlashOnce<S: InsettableShape>: ViewModifier {
    let due: Bool
    let shape: S
    let delay: Duration
    let onDone: () -> Void

    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    func body(content: Content) -> some View {
        content
            .overlay {
                if due, !reduceMotion {
                    FlashRing(shape: shape, delay: delay, onDone: onDone)
                }
            }
            .onChange(of: due) { _, now in
                if now, reduceMotion { onDone() }
            }
    }
}
