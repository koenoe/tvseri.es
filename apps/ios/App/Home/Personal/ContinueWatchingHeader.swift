import SwiftUI

/// "Continue watching", with the profile link on its line held tall and open
/// wide (under it when the line can't hold both, `SectionHeader`). Closed,
/// the link sits under the lane instead (`ContinueWatchingPanes`' footer), so
/// the header is the words alone. One tree in every pose: only the link comes
/// and goes.
struct ContinueWatchingHeader<Link: View>: View {
    let showsLink: Bool
    @ViewBuilder let link: Link

    var body: some View {
        SectionHeader(verbatim: "Continue watching") {
            if showsLink {
                link
            }
        }
    }
}
