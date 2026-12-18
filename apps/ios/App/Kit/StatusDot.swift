import SwiftUI

/// A status line's mark (the web's `AppStatus` dot): decoration, the text
/// beside it carries the meaning. It pops from 0.9 when its kind changes,
/// never on arrival; none under Reduce Motion.
struct StatusDot: View {
    enum Kind: Equatable {
        /// Nothing yet: a hollow ring
        case none
        /// Waiting: a dashed ring
        case wait
        /// Receiving: filled with the service's colour
        case receiving(Color)
        /// A stop square
        case paused
        /// Can't connect here: a short bar
        case dash
        /// A pass waiting (spec §1.1): a hollow ring, white/80
        case hollow
        /// A pass on: white, still
        case on
        /// A pass whose run is under way: white, a ring breathing out of
        /// it, the only thing on a pass that moves at rest
        case running
        /// A pass's Plex paused: two bars
        case pauseBars
        /// A pass that needs the member (signed out): a red "!"
        case need
        /// A pass with entries to review: a checklist
        case review
    }

    enum Size {
        /// A card's status line, under the name
        case card
        /// A row's line, in the caption size
        case row

        var side: CGFloat { self == .card ? 8 : 7 }
    }

    let kind: Kind
    var size: Size = .card

    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var scale: CGFloat = 1

    var body: some View {
        mark
            .frame(width: side, height: side)
            .scaleEffect(scale)
            .accessibilityHidden(true)
            .onChange(of: kind) {
                guard !reduceMotion else { return }
                scale = 0.9
                withAnimation(.easeOut(duration: 0.2)) { scale = 1 }
            }
    }

    /// A mark that is read, not a dot, needs the room for its sign
    private var side: CGFloat {
        switch kind {
        case .need, .review: 13
        default: size.side
        }
    }

    @ViewBuilder
    private var mark: some View {
        switch kind {
        case .none:
            Circle().strokeBorder(.white.opacity(0.5), lineWidth: 1.5)
        case .wait:
            Circle().strokeBorder(.white.opacity(0.5), style: StrokeStyle(lineWidth: 1.5, dash: [2, 1.5]))
        case let .receiving(colour):
            Circle().fill(colour)
        case .paused:
            RoundedRectangle(cornerRadius: 2).fill(.white.opacity(0.45))
        case .dash:
            Rectangle().fill(.white.opacity(0.5)).frame(height: 2)
        case .hollow:
            Circle().strokeBorder(.white.opacity(0.8), lineWidth: 1.5)
        case .on:
            Circle().fill(.white)
        case .running:
            Circle().fill(.white).background { RunningPulse() }
        case .pauseBars:
            HStack(spacing: 2) {
                Capsule().fill(.white)
                Capsule().fill(.white)
            }
            .padding(.horizontal, 1)
        case .need:
            Image(systemName: "exclamationmark.circle.fill")
                .resizable()
                .symbolRenderingMode(.palette)
                .foregroundStyle(Color(.ink), Color(.danger))
        case .review:
            Image(systemName: "checklist")
                .font(.system(size: 11, weight: .semibold))
                .foregroundStyle(.white)
        }
    }
}

/// The running dot's ring: scale 1 → 2.6 and opacity .55 → 0, 1.4 s
/// ease-out, looped while a run is under way. Reduce Motion: none.
private struct RunningPulse: View {
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var out = false

    var body: some View {
        if !reduceMotion {
            Circle()
                .fill(.white)
                .scaleEffect(out ? 2.6 : 1)
                .opacity(out ? 0 : 0.55)
                .onAppear {
                    withAnimation(.timingCurve(0.23, 1, 0.32, 1, duration: 1.4).repeatForever(autoreverses: false)) { out = true }
                }
        }
    }
}
