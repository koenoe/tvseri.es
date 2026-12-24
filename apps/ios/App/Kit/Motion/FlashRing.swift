import SwiftUI

/// The app's "look here" (the web's `FlashRing`): one brief white ring
/// just outside a shape that fades as it grows to 1.08, never looped. It
/// answers a state change (a first sync landing), never an arrival.
private struct FlashRing<S: InsettableShape>: View {
    let shape: S

    /// Out of sight for its first 200 ms
    @State private var started = false
    @State private var grown = false
    @State private var faded = false

    var body: some View {
        ZStack {
            if started {
                // Drawn once at its start (white at 0.9, its own size), then
                // grown and faded: the web's `FLASH_TIMING`, a gentle fade
                // and a spring with no bounce, both 0.6 s
                shape
                    // 2 pt of white outside the box, as the web's `ring-2`
                    .inset(by: -1)
                    .stroke(.white, lineWidth: 2)
                    .scaleEffect(grown ? 1.08 : 1)
                    .opacity(faded ? 0 : 0.9)
                    .onAppear {
                        #if DEBUG
                        LayoutProbe.hit(.flashRing)
                        #endif
                        withAnimation(.spring(duration: 0.6, bounce: 0)) { grown = true }
                        withAnimation(.easeOut(duration: 0.6)) { faded = true }
                    }
            }
        }
        .allowsHitTesting(false)
        .accessibilityHidden(true)
        .task {
            try? await Task.sleep(for: .milliseconds(200))
            guard !Task.isCancelled else { return }
            started = true
        }
    }
}

extension View {
    /// One `FlashRing` round this view's `shape` when `due` turns true.
    /// Reduce Motion: no ring.
    func flashOnce(when due: Bool, in shape: some InsettableShape) -> some View {
        modifier(FlashOnce(due: due, shape: shape))
    }
}

private struct FlashOnce<S: InsettableShape>: ViewModifier {
    let due: Bool
    let shape: S

    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    func body(content: Content) -> some View {
        content.overlay {
            if due, !reduceMotion { FlashRing(shape: shape) }
        }
    }
}
