import SwiftUI

extension View {
    /// The web's loading pulse (`animate-ghost`, `app/globals.css`): the
    /// block's opacity from 1 to 0.4 and back over 1.2 s, ease in-out, so
    /// every ghost in a block pulses as one layer (`ghosts.tsx`: one pulse
    /// per block, never per shape). A pulse inside a pulsing block adds none
    /// (the web's `inPulse`), so nothing dims twice. With Reduce Motion it
    /// rests at full, as the web's reduced-motion rule leaves it. `active:
    /// false` holds it still (a failed block's ghosts don't pulse).
    func ghostPulse(_ active: Bool = true) -> some View {
        modifier(GhostPulse(active: active))
    }

    /// A loading block: the real components on placeholder answers,
    /// redacted, pulsing, untouchable and silent to VoiceOver. `active:
    /// false` draws the content as it is, in the same branch, so it keeps its
    /// identity (and state) when its answer lands instead of being rebuilt.
    func placeholderState(_ active: Bool = true) -> some View {
        placeholderPage(active)
            .ghostPulse(active)
    }

    /// A loading page: as `placeholderState`, without the pulse, whose blocks
    /// pulse themselves (`ghostPulse` on each section). A page-wide opacity
    /// animation would redraw the whole page offscreen every frame.
    func placeholderPage(_ active: Bool = true) -> some View {
        redacted(reason: active ? .placeholder : [])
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

extension EnvironmentValues {
    /// A block above pulses already: ghosts inside it add no pulse of their own.
    @Entry var insideGhostPulse = false
}

private struct GhostPulse: ViewModifier {
    let active: Bool

    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @Environment(\.insideGhostPulse) private var insidePulse
    @State private var appeared = false
    @State private var visible = true
    @State private var phaseDelay: Double = 0

    func body(content: Content) -> some View {
        let own = active && !insidePulse
        // Only while on screen: a block scrolled away or gone stops costing frames.
        let pulsing = own && !reduceMotion && appeared && visible
        // The animation is scoped to the opacity alone, so the repeating
        // curve never reaches the content's own layout or changes.
        content
            .environment(\.insideGhostPulse, insidePulse || active)
            .animation(pulsing ? Self.pulse.delay(phaseDelay) : .default) { view in
                view.opacity(pulsing ? 0.4 : 1)
            }
            .onScrollVisibilityChange(threshold: 0.01) { isVisible in
                if isVisible { phaseDelay = Self.delayToNextCycle() }
                visible = isVisible
            }
            .onAppear {
                phaseDelay = Self.delayToNextCycle()
                appeared = true
            }
            .onDisappear { appeared = false }
    }

    /// 1.2 s each way, ease in-out, alternating, forever.
    private static let pulse = Animation.easeInOut(duration: 1.2).repeatForever(autoreverses: true)

    /// Blocks that start apart (a section scrolled into view) wait at full
    /// for the shared 2.4 s cycle, so every block on screen dims together.
    private static func delayToNextCycle() -> Double {
        let cycle = 2.4
        let into = Date.now.timeIntervalSinceReferenceDate.truncatingRemainder(dividingBy: cycle)
        return (cycle - into).truncatingRemainder(dividingBy: cycle)
    }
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

extension View {
    /// A control still to come (the web's `ButtonFace` and `FLAT`): its own
    /// label sizes the box, unseen, on a flat ghost in its shape, with no
    /// glass, ring or border, so the real control lands in the same box.
    /// The same branch either way, so the control keeps its identity.
    /// `fill`: `rkLine` on the white remote surface.
    func ghostFace(_ shape: some InsettableShape, active: Bool = true, fill: Color? = nil) -> some View {
        opacity(active ? 0 : 1)
            .background {
                if active { Ghost(shape: shape, fill: fill) }
            }
            // Its own pulse when it loads alone; none inside a pulsing block.
            .ghostPulse(active)
            .allowsHitTesting(!active)
            .accessibilityHidden(active)
    }
}
