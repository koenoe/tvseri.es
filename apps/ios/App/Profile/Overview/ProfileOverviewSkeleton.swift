import SwiftUI

/// Static web-matched Overview loading ghost (zero shimmer, DESIGN.md).
struct ProfileOverviewSkeleton: View {
    @Environment(\.kitWide) private var kitWide

    var body: some View {
        VStack(alignment: .leading, spacing: kitWide ? Spacing.s48 : Spacing.s32) {
            VStack(alignment: .leading, spacing: Spacing.s24) {
                headPlaceholder
                RoundedRectangle(cornerRadius: 12)
                    .fill(.white.opacity(0.05))
                    .frame(height: kitWide ? 420 : 360)
            }

            FoldPanes(stackSpacing: Spacing.s20) {
                VStack(spacing: Spacing.s20) {
                    lanePlaceholder(height: 196)
                    lanePlaceholder(height: 240)
                }
            } trailing: {
                VStack(spacing: Spacing.s20) {
                    lanePlaceholder(height: 170)
                    lanePlaceholder(height: 210)
                }
            }

            VStack(alignment: .leading, spacing: Spacing.s24) {
                headPlaceholder
                RoundedRectangle(cornerRadius: 12)
                    .fill(.white.opacity(0.05))
                    .frame(height: 300)
            }
        }
        .accessibilityHidden(true)
    }

    private var headPlaceholder: some View {
        HStack(spacing: 14) {
            RoundedRectangle(cornerRadius: 6)
                .fill(.white.opacity(0.07))
                .frame(width: 148, height: 22)
            RoundedRectangle(cornerRadius: 2)
                .fill(.white.opacity(0.08))
                .frame(height: 2)
        }
    }

    private func lanePlaceholder(height: CGFloat) -> some View {
        RoundedRectangle(cornerRadius: 16)
            .fill(.black.opacity(0.22))
            .frame(height: height)
    }
}
