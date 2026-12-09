import SwiftUI

/// "Continue watching", with the profile link on its line held tall and open
/// wide, under it when the line can't hold both (large text sizes). Closed,
/// the link sits under the lane instead (`ContinueWatchingPanes`' footer), so
/// the header is the words alone. One tree in every pose: only the link comes
/// and goes.
struct ContinueWatchingHeader<Link: View>: View {
    let showsLink: Bool
    @ViewBuilder let link: Link

    var body: some View {
        ViewThatFits(in: .horizontal) {
            HStack(alignment: .center, spacing: Spacing.s16) {
                Text(verbatim: "Continue watching")
                    .kitFont(.title2)
                    .foregroundStyle(.white)
                    .lineLimit(1)
                    .fixedSize(horizontal: true, vertical: false)
                    .accessibilityAddTraits(.isHeader)
                Spacer(minLength: Spacing.s8)
                if showsLink {
                    link
                        .fixedSize(horizontal: true, vertical: false)
                }
            }

            VStack(alignment: .leading, spacing: Spacing.s8) {
                SectionHeader(verbatim: "Continue watching", style: .row)
                if showsLink {
                    link
                }
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }
}
