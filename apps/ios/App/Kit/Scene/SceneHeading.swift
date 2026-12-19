import SwiftUI

/// A scene's words: the episode-code chip beside its kicker, the headline
/// and one line (the web's `ErrorState`).
struct SceneHeading: View {
    let code: String
    let kicker: String
    let title: String
    let line: String

    @Environment(\.pose) private var pose

    var body: some View {
        let titleSize: CGFloat = pose == .closed ? 28 : 32

        VStack(alignment: .leading, spacing: Spacing.s12) {
            HStack(spacing: 10) {
                Text(verbatim: code)
                    .kitFont(.caption, weight: .semibold)
                    .monospacedDigit()
                    .tracking(0.24)
                    .foregroundStyle(.white)
                    .padding(.horizontal, Spacing.s8)
                    .frame(minWidth: 54, minHeight: 22)
                    .background(.white.opacity(0.16), in: RoundedRectangle(cornerRadius: 6))
                Text(verbatim: kicker)
                    .kitFont(.overline)
                    .textCase(.uppercase)
                    .foregroundStyle(.white.opacity(0.8))
            }
            // The board's 28 / 32 bold over the web's `text-title-1`
            // (24, 32 from md). Through the kit: a size scaled once with
            // Dynamic Type (a scaled metric under `relativeTo` scaled it
            // twice) and the weight Inter really draws.
            Text(verbatim: title)
                .kitFont(.title1, weight: .bold, size: titleSize, lineHeight: titleSize + 4, tracking: -0.02)
                .foregroundStyle(.white)
                .accessibilityAddTraits(.isHeader)
            // The web's `ErrorState` body: `text-body text-white/80`.
            Text(verbatim: line)
                .kitFont(.body)
                .foregroundStyle(.white.opacity(0.8))
        }
    }
}
