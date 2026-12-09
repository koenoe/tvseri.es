import SwiftUI

extension View {
    /// The web's loading pulse (`animate-ghost`, `app/globals.css`): the
    /// whole block's opacity from 1 to 0.4 and back over 1.2 s, ease in-out,
    /// so every ghost in a block pulses as one layer (`ghosts.tsx`: one pulse
    /// per block, never per shape). With Reduce Motion it rests at full, as
    /// the web's reduced-motion rule leaves it. `active: false` holds it
    /// still (a failed block's ghosts don't pulse).
    func ghostPulse(_ active: Bool = true) -> some View {
        modifier(GhostPulse(active: active))
    }

    /// A loading state: the real components on placeholder answers, redacted,
    /// pulsing, untouchable and silent to VoiceOver. `active: false` draws
    /// the content as it is, in the same branch, so it keeps its identity
    /// (and state) when its answer lands instead of being rebuilt, and an
    /// enclosing page's background ink and hero backdrop stay solid while
    /// only its text blocks load.
    func placeholderState(_ active: Bool = true) -> some View {
        redacted(reason: active ? .placeholder : [])
            .ghostPulse(active)
            .allowsHitTesting(!active)
            .accessibilityHidden(active)
    }
}

/// `placeholderState(active)` as a modifier, for `EpisodeFacts`, which
/// another branch is changing; it moves to `placeholderState(_:)` there.
struct ConditionalPlaceholder: ViewModifier {
    let active: Bool

    func body(content: Content) -> some View {
        content.placeholderState(active)
    }
}

private struct GhostPulse: ViewModifier {
    let active: Bool

    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var started = false

    func body(content: Content) -> some View {
        let pulsing = active && !reduceMotion && started
        // The animation is scoped to the opacity alone, so the repeating
        // curve never reaches the content's own layout or changes.
        content
            .animation(pulsing ? Self.pulse : .default) { view in
                view.opacity(pulsing ? 0.4 : 1)
            }
            .onAppear { started = true }
            .onDisappear { started = false }
    }

    /// 1.2 s each way, ease in-out, alternating, forever.
    private static let pulse = Animation.easeInOut(duration: 1.2).repeatForever(autoreverses: true)
}

/// Visual look of a ghost block (`GHOST_LOOK`, `components/ui/row/RowGhosts.tsx`):
/// loading white/5; retrying a dashed white/14 edge on white/6; failed the dashed edge alone.
enum GhostLook {
    case loading, retrying, failed

    /// Loading and retrying pulse; a failed block stays still.
    var pulses: Bool { self != .failed }
}

/// A ghost shape in one of the web's looks (`GHOST_LOOK`,
/// `components/ui/row/RowGhosts.tsx`): loading white/5; retrying a dashed
/// white/14 edge on white/6; failed the dashed edge alone. It doesn't pulse
/// itself: the block around it does (`ghostPulse(look.pulses)`).
struct Ghost<S: InsettableShape>: View {
    typealias Look = GhostLook

    let shape: S
    var look: GhostLook = .loading
    /// The fill on the white remote surface (`rkLine`) instead of white/5.
    var fill: Color?

    var body: some View {
        shape
            .fill(fillColor)
            .overlay {
                if look != .loading {
                    shape.strokeBorder(.white.opacity(0.14), style: StrokeStyle(lineWidth: 1, dash: [3, 3]))
                }
            }
            .accessibilityHidden(true)
    }

    private var fillColor: Color {
        switch look {
        case .loading: fill ?? .white.opacity(0.05)
        case .retrying: .white.opacity(0.06)
        case .failed: .clear
        }
    }
}
