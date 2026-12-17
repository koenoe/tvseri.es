import SwiftUI

extension View {
    /// The first SwiftUI update of a wallet taking a pass costs 26–39 ms, so a screen that issues passes pays it unseen, at rest.
    ///
    /// Measured 17 Dec (closed, Debug, cold process) against 4–11 ms warm,
    /// whatever the pass's logo, loops or animation. Once the screen's
    /// presentation has come to rest (never inside its push or sheet), an
    /// unseen wallet starts empty, issues a pass, issues a second and
    /// brings the first back to the front, then leaves the tree. It asks
    /// for no picture (an empty logo), writes nothing but its own stage,
    /// takes no touches and is hidden from VoiceOver; once per appearance.
    func passPrewarm(_ candidate: PassFace?) -> some View {
        background(alignment: .top) { PassPrewarm(candidate: candidate) }
    }
}

private struct PassPrewarm: View {
    let candidate: PassFace?
    /// A loading ghost of the list prewarms nothing: the real list that
    /// replaces it does, once
    @Environment(\.redactionReasons) private var redaction

    @State private var stage = Stage.idle

    private enum Stage: CaseIterable { case idle, empty, one, two, lifted, done }

    var body: some View {
        ZStack {
            if let candidate, stage != .idle, stage != .done {
                wallet(candidate)
                    // Drawn, so its gradients, shadows and animators are
                    // set up; never seen and never touched
                    .opacity(0.001)
                    .allowsHitTesting(false)
                    .accessibilityHidden(true)
            }
        }
        .onPresentationSettled {
            guard candidate != nil, stage == .idle, !redaction.contains(.placeholder) else { return }
            #if DEBUG
            PassPrewarmRuns.count += 1
            #endif
            Task { @MainActor in
                for next in [Stage.empty, .one, .two, .lifted, .done] {
                    await Task.yield()
                    try? await Task.sleep(for: .milliseconds(34))
                    withAnimation(next == .done ? nil : PassMotion.hero) { stage = next }
                }
                #if DEBUG
                PassPrewarmRuns.finished += 1
                #endif
            }
        }
    }

    private func wallet(_ candidate: PassFace) -> some View {
        let first = PassFace(id: "\u{0}prewarm.1", name: candidate.name, logo: .url(""), look: candidate.look, status: candidate.status, dot: .on, slot: .pill(candidate.name))
        let second = PassFace(id: "\u{0}prewarm.2", name: candidate.name, logo: .url(""), look: candidate.look, status: candidate.status, dot: .running)
        let faces: [PassFace] = switch stage {
        case .idle, .empty, .done: []
        case .one: [first]
        case .two, .lifted: [first, second]
        }
        return PassWallet(
            faces: faces,
            front: stage == .lifted ? first.id : faces.last?.id ?? first.id,
            chevron: .right,
            issuing: [second.id, first.id],
            onFront: { _ in }
        ) { _ in
            VStack(spacing: Spacing.s8) {
                PassBar()
                PassBar(progress: 0.5)
                HStack {
                    ForEach(Self.dots.indices, id: \.self) { StatusDot(kind: Self.dots[$0]) }
                }
            }
        }
    }

    private static let dots: [StatusDot.Kind] = [.hollow, .on, .running, .pauseBars, .need]
}

#if DEBUG
/// Prewarms started in this process, for the tests' once-per-appearance check
@MainActor
enum PassPrewarmRuns {
    static var count = 0
    /// Prewarms that reached their end
    static var finished = 0
}
#endif
