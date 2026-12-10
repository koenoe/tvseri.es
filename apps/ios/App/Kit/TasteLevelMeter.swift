import Core
import SwiftUI

/// The 6-step taste match meter (`LevelMeter.tsx` + `levels.ts`): exact web
/// hex palette and rising bar heights across `.chip` (inline chips), `.row`
/// (Circle person rows), and `.card` (Visitor `MatchCard`).
struct TasteLevelMeter: View {
    enum Size {
        case chip
        case row
        case card

        var barWidth: CGFloat {
            switch self {
            case .chip: 3
            case .row: 4
            case .card: 10
            }
        }

        var barGap: CGFloat {
            switch self {
            case .chip: 1.5
            case .row: 2
            case .card: 4
            }
        }

        var heights: [CGFloat] {
            switch self {
            case .chip: [5, 6, 7, 8, 9, 10]
            case .row: [7, 8, 9, 11, 12, 13]
            case .card: [10, 12, 14, 16, 18, 20]
            }
        }
    }

    let level: SeriesMe.TasteLevel?
    let size: Size

    @Environment(\.redactionReasons) private var redaction

    init(level: SeriesMe.TasteLevel?, size: Size = .row) {
        self.level = level
        self.size = size
    }

    init(level: SeriesMe.TasteLevel, compact: Bool = false) {
        self.level = level
        self.size = compact ? .chip : .row
    }

    var body: some View {
        let theme = TasteLevelTheme.resolve(level)
        // On a placeholder answer the meter is a flat ghost: every bar
        // white/5, so no level shows before the answer (owner, 9 Dec).
        let ghost = redaction.contains(.placeholder)

        HStack(alignment: .bottom, spacing: size.barGap) {
            ForEach(0..<6, id: \.self) { index in
                RoundedRectangle(cornerRadius: 1.5)
                    .fill(ghost ? .white.opacity(0.05) : index < theme.litSteps ? theme.color : .white.opacity(0.14))
                    .frame(width: size.barWidth, height: size.heights[index])
            }
        }
        .accessibilityHidden(true)
    }
}
