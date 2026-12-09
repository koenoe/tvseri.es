import Core
import SwiftUI

/// Web `MatchKey` (`circle/_components/MatchKey.tsx`): explains how shared
/// favourite, finished, and watched series score taste compatibility across all 6 tiers.
struct ProfileCircleMatchKey: View {
    private static let tiers: [(SeriesMe.TasteLevel, String)] = [
        (.super, "Super"),
        (.veryHigh, "Very high"),
        (.high, "High"),
        (.medium, "Medium"),
        (.low, "Low"),
        (.veryLow, "Very low"),
    ]

    var body: some View {
        let shape = RoundedRectangle(cornerRadius: 16)
        VStack(alignment: .leading, spacing: 0) {
            Text("How a match is made")
                .font(
                    Font.custom(KitFont.Face.inter.name, size: 15, relativeTo: .headline)
                        .weight(.semibold)
                )
                .foregroundStyle(.white)

            Text("Series you both favourited count 3, both finished 2, any other shared series 1. Under 5 shared series there is no level yet.")
                .kitFont(.bodySm)
                .foregroundStyle(.white.opacity(0.7))
                .padding(.top, Spacing.s12)

            VStack(alignment: .leading, spacing: 2) {
                ForEach(Self.tiers, id: \.0.rawValue) { tier, title in
                    HStack(spacing: Spacing.s12) {
                        Circle()
                            .fill(TasteLevelTheme.resolve(tier).color)
                            .frame(width: 8, height: 8)
                            .accessibilityHidden(true)

                        Text(title)
                            .kitFont(.bodySm, weight: .medium)
                            .foregroundStyle(.white.opacity(0.8))

                        Spacer(minLength: 0)
                    }
                    .padding(.horizontal, Spacing.s12)
                    .frame(height: 32)
                }
            }
            .padding(.top, Spacing.s16)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(Spacing.s20)
        .background(.black.opacity(0.22), in: shape)
    }
}
