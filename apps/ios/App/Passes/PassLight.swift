import SwiftUI

/// The light across a pass's face as it is issued (spec §3): a band 40% of
/// the pass wide, skewed −14°, white at .22 in its middle, travelling from
/// −120% to 330% of its width while it fades in and out: 760 ms ease-out,
/// starting at 42% of the rise. Once per `trigger`; transform and opacity
/// only. Reduce Motion: none.
struct PassLight: View {
    let trigger: Int

    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    private struct Phase {
        var x: CGFloat = -1.2
        var opacity: Double = 0
    }

    private static let delay = PassMotion.heroSettles * 0.42
    private static let skew = CGAffineTransform(a: 1, b: 0, c: tan(-14 * .pi / 180), d: 1, tx: 0, ty: 0)
    private static let curve = UnitCurve.bezier(startControlPoint: UnitPoint(x: 0.23, y: 1), endControlPoint: UnitPoint(x: 0.32, y: 1))

    var body: some View {
        if !reduceMotion {
            GeometryReader { proxy in
                let width = proxy.size.width * 0.4
                let rise = -proxy.size.height * 0.1
                LinearGradient(colors: [.clear, .white.opacity(0.22), .clear], startPoint: .leading, endPoint: .trailing)
                    .frame(width: width, height: proxy.size.height * 1.2)
                    .transformEffect(Self.skew)
                    .keyframeAnimator(initialValue: Phase(), trigger: trigger) { band, phase in
                        band
                            .offset(x: phase.x * width, y: rise)
                            .opacity(phase.opacity)
                    } keyframes: { _ in
                        KeyframeTrack(\.x) {
                            LinearKeyframe(-1.2, duration: Self.delay)
                            LinearKeyframe(3.3, duration: 0.76, timingCurve: Self.curve)
                        }
                        KeyframeTrack(\.opacity) {
                            LinearKeyframe(0, duration: Self.delay)
                            LinearKeyframe(1, duration: 0.22, timingCurve: Self.curve)
                            LinearKeyframe(0, duration: 0.54)
                        }
                    }
            }
            .clipShape(PassGround.shape)
            .allowsHitTesting(false)
            .accessibilityHidden(true)
        }
    }
}

/// A pass being issued: a slow light looping across it (1.8 s linear) and
/// a 3 high indeterminate bar. Reduce Motion: no loop, the bar half lit.
struct PassIssuingSweep: View {
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var across = false

    private static let skew = CGAffineTransform(a: 1, b: 0, c: tan(-12 * .pi / 180), d: 1, tx: 0, ty: 0)

    var body: some View {
        if !reduceMotion {
            GeometryReader { proxy in
                let width = proxy.size.width * 0.45
                LinearGradient(colors: [.clear, .white.opacity(0.09), .clear], startPoint: .leading, endPoint: .trailing)
                    .frame(width: width, height: proxy.size.height * 1.4)
                    .transformEffect(Self.skew)
                    .offset(x: (across ? 3.2 : -1.2) * width, y: -proxy.size.height * 0.2)
                    .onAppear {
                        withAnimation(.linear(duration: 1.8).repeatForever(autoreverses: false)) { across = true }
                    }
            }
            .clipShape(PassGround.shape)
            .allowsHitTesting(false)
            .accessibilityHidden(true)
        }
    }
}

/// The 3 high bar: indeterminate (a third of it travelling −100% → 300%,
/// 1.4 s ease-in-out, looped), or `progress` when the run knows it.
/// Reduce Motion: full width at .5.
struct PassBar: View {
    var progress: Double?

    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var across = false

    var body: some View {
        Capsule()
            .fill(.white.opacity(0.14))
            .overlay(alignment: .leading) {
                GeometryReader { proxy in
                    if let progress {
                        Capsule().fill(.white).frame(width: proxy.size.width * progress)
                            .animation(PassMotion.move, value: progress)
                    } else if reduceMotion {
                        Capsule().fill(.white.opacity(0.5))
                    } else {
                        let width = proxy.size.width / 3
                        Capsule().fill(.white)
                            .frame(width: width)
                            .offset(x: (across ? 3 : -1) * width)
                            .onAppear {
                                withAnimation(.easeInOut(duration: 1.4).repeatForever(autoreverses: false)) { across = true }
                            }
                    }
                }
            }
            .clipShape(.capsule)
            .frame(height: 3)
            .accessibilityHidden(true)
    }
}
