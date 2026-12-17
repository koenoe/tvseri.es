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
        /// A problem: red, as the line's text
        case danger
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
            .frame(width: size.side, height: size.side)
            .scaleEffect(scale)
            .accessibilityHidden(true)
            .onChange(of: kind) {
                guard !reduceMotion else { return }
                scale = 0.9
                withAnimation(.easeOut(duration: 0.2)) { scale = 1 }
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
        case .danger:
            Circle().fill(Color(.danger))
        }
    }
}
