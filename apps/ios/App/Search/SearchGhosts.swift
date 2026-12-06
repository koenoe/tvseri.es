import Core
import SwiftUI

/// While a query is out: an overline and six poster ghosts with their two
/// lines, three across, static (no shimmer), as the web's.
struct SearchGhosts: View {
    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s12) {
            Capsule().fill(Color.rkLine).frame(width: 44, height: 8).frame(height: 20)
            LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 12, alignment: .top), count: 3), alignment: .leading, spacing: 24) {
                ForEach(0..<6, id: \.self) { _ in
                    VStack(alignment: .leading, spacing: 10) {
                        RoundedRectangle(cornerRadius: 10).fill(Color.rkLine).aspectRatio(2 / 3, contentMode: .fit)
                        VStack(alignment: .leading, spacing: 12) {
                            Capsule().fill(Color.rkLine).frame(height: 10).padding(.trailing, 20)
                            Capsule().fill(Color.rkLine).frame(width: 40, height: 8)
                        }
                        .padding(.vertical, 5)
                    }
                }
            }
        }
        .ghostPulse()
        .accessibilityHidden(true)
    }
}
