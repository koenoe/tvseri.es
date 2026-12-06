import Core
import SwiftUI

/// The season line's facts, in the web's order: the date, the count, the
/// last fact (a time, complete, or the one pink phrase), the binge day and
/// what was skipped.
struct SeasonFacts: View {
    let facts: Season.Facts

    var body: some View {
        if !facts.date.isEmpty {
            MetaItem(text: facts.date, symbol: "calendar")
        }
        if !facts.count.isEmpty {
            MetaItem(text: facts.count, symbol: "square.stack")
        }
        if let last = facts.last, last.kind != .unknown || !last.text.isEmpty {
            MetaItem(text: last.text, symbol: Self.symbol(last.kind), color: last.kind == .pink ? .pinkLight : .white.opacity(0.6))
        }
        if let binge = facts.binge {
            MetaItem(text: binge, symbol: "forward.fill")
        }
        if let skipped = facts.skipped {
            MetaItem(text: skipped, symbol: "arrow.uturn.forward")
        }
    }

    private static func symbol(_ kind: Season.Last.Kind) -> String? {
        switch kind {
        case .clock, .pink: "clock"
        case .eye: "eye"
        case .unknown: nil
        }
    }
}
