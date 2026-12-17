import SwiftUI

/// Pays a wallet's first-use costs before any tap does. A cold process's
/// first issue spent 26–39 ms of its tap in SwiftUI's first update of a
/// wallet taking a new pass (17 Dec, closed, Debug), whatever its logo,
/// loops or animation, against 4–11 warm: so an unseen wallet issues a
/// pass (light, sweep, bar, breathing logo) and brings the other to the
/// front, once, as the screen appears, and the logos that may be issued
/// are decoded into memory. Then it leaves the tree.
struct PassPrewarm: View {
    /// What may be issued here (the services a member can connect)
    let candidates: [PassFace]

    @Environment(\.pose) private var pose
    @Environment(\.displayScale) private var displayScale
    @State private var stage = Stage.one

    private enum Stage { case one, issued, lifted, done }

    var body: some View {
        ZStack {
            if stage != .done, let first = candidates.first {
                let second = PassFace(id: "\u{0}prewarm", name: first.name, logo: first.logo, look: first.look, status: first.status, dot: .running, slot: .pill(first.name))
                let faces = stage == .one ? [first] : [first, second]
                PassWallet(
                    faces: faces,
                    front: stage == .issued ? second.id : first.id,
                    chevron: .right,
                    issuing: [second.id],
                    prewarms: false,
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
                // Drawn, so its gradients, shadows and animators are set
                // up; never seen and never touched
                .opacity(0.001)
                .allowsHitTesting(false)
                .accessibilityHidden(true)
            }
        }
        .task {
            guard !candidates.isEmpty else { return }
            let logos = candidates.compactMap { face -> String? in
                if case let .url(url) = face.logo { return url }
                return nil
            }
            async let warmed: Void = ServiceLogoWarm(pose: pose, displayScale: displayScale)(logos: logos)
            for next in [Stage.issued, .lifted] {
                await Task.yield()
                try? await Task.sleep(for: .milliseconds(34))
                withAnimation(PassMotion.hero) { stage = next }
            }
            await warmed
            try? await Task.sleep(for: .milliseconds(34))
            stage = .done
        }
    }

    private static let dots: [StatusDot.Kind] = [.hollow, .on, .running, .pauseBars, .need]
}
