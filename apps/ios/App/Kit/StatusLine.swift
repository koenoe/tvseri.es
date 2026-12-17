import Core
import SwiftUI

/// A status line: its mark, then the words (the web's `AppStatus`). A card's
/// (`card`) is in the meta size and wraps; a Your services row's (`row`) is
/// one line in the caption size, cut with an ellipsis, so every row keeps
/// its height (the open card says the rest). A new line swaps in (`Swap`),
/// its dot popping.
struct StatusLine: View {
    let dot: StatusDot.Kind
    let text: String
    let colour: Color
    var size: StatusDot.Size = .card

    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    var body: some View {
        let words = MiddleDot.keptWithPartBefore(text)
        HStack(alignment: .firstTextBaseline, spacing: size == .card ? Spacing.s8 : Spacing.s6) {
            StatusDot(kind: dot, size: size)
                // its middle on the line's x-height
                .alignmentGuide(.firstTextBaseline) { $0[.bottom] }
            ZStack(alignment: .topLeading) {
                Text(verbatim: words)
                    .kitFont(size == .card ? .meta : .caption)
                    .foregroundStyle(colour)
                    .lineLimit(size == .card ? nil : 1)
                    .fixedSize(horizontal: false, vertical: size == .card)
                    .id(words)
                    .transition(Swap.transition(reduceMotion: reduceMotion))
            }
        }
    }
}

extension StatusDot.Kind {
    /// The server's mark; `brand` fills the receiving dot
    init(_ dot: ConnectionCard.Status.Dot, brand: String) {
        switch dot {
        // A fault reads as the ring it was, a run as the brand's dot, until the pass draws its own
        case .none, .need: self = .none
        case .wait: self = .wait
        case .receiving, .running: self = .receiving(Color(hex: brand, fallback: .white))
        case .paused: self = .paused
        case .dash: self = .dash
        }
    }

    /// The same mark on a pass, white on the brand's ground (spec §1.1)
    init(pass dot: ConnectionCard.Status.Dot) {
        switch dot {
        case .none: self = .none
        case .wait: self = .hollow
        case .receiving: self = .on
        case .running: self = .running
        case .paused: self = .pauseBars
        case .need: self = .need
        case .dash: self = .dash
        }
    }
}
