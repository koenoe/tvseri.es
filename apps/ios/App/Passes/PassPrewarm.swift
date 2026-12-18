import SwiftUI

extension View {
    /// The first SwiftUI update of a stack taking a pass costs 26–39 ms, so a screen that issues passes pays it unseen, at rest.
    ///
    /// Measured 17 Dec (closed, Debug, cold process) against 4–11 ms warm,
    /// whatever the pass's logo, loops or animation. Once the screen's
    /// presentation has come to rest (never inside its push or sheet), an
    /// unseen stack starts empty, issues a pass and a second, then leaves
    /// the tree. It asks
    /// for no picture (an empty logo), writes nothing but its own stage,
    /// takes no touches and is hidden from VoiceOver; once per appearance.
    /// An opened page's first parts cost as much (18 Dec, 36 and 39 ms): in
    /// Settings the same turn makes one, the pass then its blocks.
    func passPrewarm(_ candidate: PassFace?, @ViewBuilder pass: @escaping () -> some View = { EmptyView() }, @ViewBuilder blocks: @escaping () -> some View = { EmptyView() }) -> some View {
        background(alignment: .top) { PassPrewarm(candidate: candidate, pass: pass, blocks: blocks) }
    }
}

private struct PassPrewarm<Opened: View, Blocks: View>: View {
    let candidate: PassFace?
    @ViewBuilder let pass: () -> Opened
    @ViewBuilder let blocks: () -> Blocks
    /// A loading ghost of the list prewarms nothing: the real list that
    /// replaces it does, once
    @Environment(\.redactionReasons) private var redaction

    @State private var stage = Stage.idle

    private typealias Stage = PassPrewarmStage

    var body: some View {
        ZStack {
            if let candidate, stage != .idle, stage != .done {
                // Not Settings' own stack: it measures and opens nothing
                VStack(spacing: 0) {
                    if stage == .page || stage == .blocks {
                        ScrollView {
                            VStack(spacing: Spacing.s12) {
                                pass()
                                if stage == .blocks { blocks() }
                            }
                        }
                        .background { PassOpenGround(look: candidate.look, room: PassRoom()) }
                    } else {
                        stack(candidate)
                    }
                }
                    .environment(\.passFlight, nil)
                    // Drawn, so its gradients, shadows and animators are
                    // set up; never seen and never touched
                    .opacity(0.001)
                    .allowsHitTesting(false)
                    .accessibilityHidden(true)
            }
        }
        .onPresentationSettled(after: SettingsMotion.slide) {
            guard candidate != nil, stage == .idle, !redaction.contains(.placeholder) else { return }
            #if DEBUG
            PassPrewarmRuns.count += 1
            #endif
            Task { @MainActor in
                for next in [Stage.empty, .one, .two, .page, .blocks, .done] {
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

    private func stack(_ candidate: PassFace) -> some View {
        let first = PassFace(id: "\u{0}prewarm.1", name: candidate.name, logo: .url(""), look: candidate.look, status: .init(line: candidate.name, dot: .on), slot: .review(candidate.name))
        let second = PassFace(id: "\u{0}prewarm.2", name: candidate.name, logo: .url(""), look: candidate.look, status: .init(line: candidate.name, dot: .running))
        let faces: [PassFace] = switch stage {
        case .idle, .empty, .page, .blocks, .done: []
        case .one: [first]
        case .two: [first, second]
        }
        return PassStack(faces: faces, issuing: [second.id, first.id]) { _ in
            VStack(spacing: Spacing.s8) {
                PassBar()
                PassBar(progress: 0.5)
                HStack {
                    ForEach(dots.indices, id: \.self) { StatusDot(kind: dots[$0]) }
                }
            }
        }
    }

    private var dots: [StatusDot.Kind] { [.hollow, .on, .running, .pauseBars, .need, .review] }
}

private enum PassPrewarmStage { case idle, empty, one, two, page, blocks, done }

#if DEBUG
/// Prewarms started in this process, for the tests' once-per-appearance check
@MainActor
enum PassPrewarmRuns {
    static var count = 0
    /// Prewarms that reached their end
    static var finished = 0
}
#endif
