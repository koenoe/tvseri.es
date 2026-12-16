import SwiftUI

/// Service tiles still to come, `rows` rows in the services grid's columns,
/// each the real tile's surface: the skeleton's, a region switch's and the
/// failed card's.
struct WelcomeServiceGhostGrid: View {
    let rows: Int

    @Environment(\.pose) private var pose
    @Environment(\.kitWide) private var kitWide

    var body: some View {
        let count = WelcomeLayout.serviceColumnCount(for: pose, kitWide: kitWide)
        LazyVGrid(columns: WelcomeLayout.serviceColumns(count), spacing: Spacing.s12) {
            ForEach(0..<(count * rows), id: \.self) { _ in
                VStack(spacing: Spacing.s8) {
                    Ghost(shape: RoundedRectangle(cornerRadius: 12))
                        .frame(width: 56, height: 56)
                    GhostLine(.caption, width: .points(54))
                }
                .frame(maxWidth: .infinity)
                .padding(.vertical, Spacing.s16)
                .background(.white.opacity(0.04), in: RoundedRectangle(cornerRadius: 16))
                .overlay {
                    RoundedRectangle(cornerRadius: 16)
                        .strokeBorder(.white.opacity(0.06), lineWidth: 1)
                }
            }
        }
        .ghostPulse()
        .accessibilityHidden(true)
    }
}
