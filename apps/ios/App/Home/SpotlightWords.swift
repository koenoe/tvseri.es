import Core
import SwiftUI

struct SpotlightWords: View {
    let tile: Home.Tile

    @Environment(\.pose) private var pose

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s12) {
            if !tile.label.isEmpty {
                RankPill(text: tile.label)
            }
            if tile.logo.isEmpty {
                // In the logo's own box: one height for every slide, logo or not.
                Text(tile.title)
                    .kitFont(.display)
                    .foregroundStyle(.white)
                    .lineLimit(pose == .wide ? 2 : 1)
                    .minimumScaleFactor(0.4)
                    .frame(width: pose.spotlightLogo.width, height: pose.spotlightLogo.height, alignment: .bottomLeading)
            } else {
                Picture(tile.logo, .logo)
                    .frame(width: pose.spotlightLogo.width, height: pose.spotlightLogo.height, alignment: .bottomLeading)
            }
            if !tile.facts.isEmpty {
                SpotlightFacts(facts: tile.facts)
            }
            if !tile.line.isEmpty {
                Text(tile.line)
                    .kitFont(.body)
                    .foregroundStyle(.white.opacity(0.8))
                    .lineLimit(1)
            }
        }
    }
}
