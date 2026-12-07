import Core
import SwiftUI

/// The credits box (`CreditsRoll.tsx`): a real vertical `ScrollView`, the
/// sheet's only one, so a finger can always scroll it.
///
/// While the list is taller than the box it rolls like end credits: 30 pt/s,
/// linear, after a 1 s wait, two passes over the list drawn twice so the
/// loop has no seam, then it rests at the top. The roll is a transform on
/// the content inside the scroller; the first touch stops it where it is
/// and hands that place to the scroll view, so the finger scrolls on from
/// there (the web's touch rule, on every pose). Reduce Motion, VoiceOver and
/// the loading placeholder never roll: a plain scroller.
///
/// Masked at the top and bottom 14% open wide; closed and tall the web's
/// below-lg mask, 32 pt in at the top and 24 at the foot (the board).
struct CreditsRoll: View {
    let credits: [Episode.Credit]
    let wide: Bool

    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @Environment(\.accessibilityVoiceOverEnabled) private var voiceOver
    @Environment(\.redactionReasons) private var redaction
    @State private var position = ScrollPosition(edge: .top)
    /// One pass: the height of the list drawn once.
    @State private var pass: CGFloat = 0
    /// The box's height.
    @State private var box: CGFloat = 0
    /// When the roll's first pass begins (after the wait), while rolling.
    @State private var start: Date?
    /// A touch stopped it, or its two passes ended.
    @State private var stopped = false

    /// The web's pace and wait.
    private static let speed: Double = 30
    private static let wait: Double = 1

    var body: some View {
        ScrollView {
            TimelineView(.animation(minimumInterval: nil, paused: !rolling)) { context in
                VStack(spacing: 0) {
                    CreditBlocks(credits: credits, wide: wide)
                        .onGeometryChange(for: CGFloat.self) { $0.size.height } action: { pass = $0 }
                    if rolling {
                        CreditBlocks(credits: credits, wide: wide, copy: true)
                    }
                }
                .offset(y: -offset(at: context.date))
            }
            // Still, the list ends clear of the bottom fade (the web's pb-8).
            .padding(.bottom, rolling || wide ? 0 : Spacing.s32)
            .padding(.horizontal, wide ? 0 : Spacing.s20)
        }
        .scrollPosition($position)
        .scrollIndicators(.hidden)
        .scrollBounceBehavior(.basedOnSize)
        .onGeometryChange(for: CGFloat.self) { $0.size.height } action: { box = $0 }
        // `tracking` is the finger down, before it moves: the hand-over
        // happens before the scroll view starts following it.
        .onScrollPhaseChange { _, phase in
            if phase == .tracking || phase == .interacting {
                handOver()
            }
        }
        .task(id: rolling) {
            guard rolling else { return }
            start = Date.now.addingTimeInterval(Self.wait)
            try? await Task.sleep(for: .seconds(Self.wait + 2 * Double(pass) / Self.speed))
            guard !Task.isCancelled else { return }
            // Two passes end where the first began: the top, with no jump.
            stopped = true
            start = nil
        }
        .mask { fade }
        .accessibilityIdentifier("episode-credits")
    }

    /// Rolls across every pose whenever one pass overflows the box (matching
    /// web's `CreditsRoll.tsx`), and stops cleanly on the first touch so the
    /// finger takes over from where the roll left off. Never rolls with Reduce
    /// Motion, VoiceOver, or loading placeholders.
    private var rolling: Bool {
        !stopped && !reduceMotion && !voiceOver && redaction.isEmpty && box > 0 && pass > box
    }

    /// How far the roll has carried the list at `date`, within one pass: the
    /// second copy stands where the first began, so wrapping is seamless.
    private func offset(at date: Date) -> CGFloat {
        guard rolling, let start, pass > 0 else { return 0 }
        let elapsed = date.timeIntervalSince(start)
        guard elapsed > 0 else { return 0 }
        return CGFloat(elapsed * Self.speed).truncatingRemainder(dividingBy: pass)
    }

    /// The touch takes over: the list stays where the roll left it, now as
    /// the scroll view's own position, drawn once.
    private func handOver() {
        guard rolling else { return }
        let reached = offset(at: .now)
        stopped = true
        start = nil
        position.scrollTo(y: reached)
    }

    @ViewBuilder private var fade: some View {
        if wide {
            LinearGradient(
                stops: [
                    .init(color: .clear, location: 0),
                    .init(color: .black, location: 0.14),
                    .init(color: .black, location: 0.86),
                    .init(color: .clear, location: 1),
                ],
                startPoint: .top,
                endPoint: .bottom
            )
        } else {
            VStack(spacing: 0) {
                LinearGradient(colors: [.clear, .black], startPoint: .top, endPoint: .bottom)
                    .frame(height: Spacing.s32)
                Color.black
                LinearGradient(colors: [.black, .clear], startPoint: .top, endPoint: .bottom)
                    .frame(height: Spacing.s24)
            }
        }
    }
}
