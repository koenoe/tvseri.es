import Core
import SwiftUI

/// Information, in the web's order: one column closed, two held tall, four
/// open wide (two per display: an even count divides at the fold, HIG
/// Designing for iPhone Duo).
struct InformationSection: View {
    let information: [Series.Fact]

    @Environment(\.pose) private var pose

    var body: some View {
        if !information.isEmpty {
            VStack(alignment: .leading, spacing: Spacing.s24) {
                SectionHeader(title: .seriesInformation)
                if pose == .wide {
                    // Two columns a pane, the panes meeting at the fold.
                    let half = (information.count + 1) / 2
                    FoldPanes {
                        grid(Array(information.prefix(half)), columns: 2)
                    } trailing: {
                        grid(Array(information.dropFirst(half)), columns: 2)
                    }
                } else {
                    grid(information, columns: pose == .tall ? 2 : 1)
                }
            }
        }
    }

    private func grid(_ facts: [Series.Fact], columns: Int) -> some View {
        let items = Array(repeating: GridItem(.flexible(), spacing: Spacing.s16, alignment: .topLeading), count: columns)
        return LazyVGrid(columns: items, alignment: .leading, spacing: Spacing.s16) {
            ForEach(Array(facts.enumerated()), id: \.offset) { _, fact in
                VStack(alignment: .leading, spacing: 2) {
                    Text(fact.label)
                        .kitFont(.meta)
                        .foregroundStyle(.white.opacity(0.6))
                    Text(fact.value)
                        .kitFont(.bodySm)
                        .foregroundStyle(.white)
                }
                .accessibilityElement(children: .combine)
            }
        }
    }
}
