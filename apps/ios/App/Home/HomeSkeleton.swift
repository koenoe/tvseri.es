import SwiftUI

/// Home before its first answer: ghosts that mirror the Spotlight's words
/// and a poster row, on the default ground (no slide colour yet).
struct HomeSkeleton: View {
    @Environment(\.pose) private var pose

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s16) {
            Spacer()
            ghost(width: 220, height: 64)
            ghost(width: 160, height: 14)
            ghost(width: 260, height: 14)
            HStack(spacing: pose.gutter) {
                ForEach(0..<4, id: \.self) { _ in
                    RoundedRectangle(cornerRadius: 10)
                        .fill(.white.opacity(0.05))
                        .frame(width: 140, height: 210)
                }
            }
            .padding(.top, Spacing.s48)
        }
        .padding(.horizontal, Spacing.page)
        .padding(.bottom, Spacing.s32)
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .bottomLeading)
        .clipped()
        .background(Color(.ground).ignoresSafeArea())
        .accessibilityHidden(true)
    }

    private func ghost(width: CGFloat, height: CGFloat) -> some View {
        RoundedRectangle(cornerRadius: 6)
            .fill(.white.opacity(0.08))
            .frame(width: width, height: height)
    }
}
