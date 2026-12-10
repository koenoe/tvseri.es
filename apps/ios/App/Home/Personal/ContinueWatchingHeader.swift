import SwiftUI

/// "Continue watching", with the profile link on its line held tall and open
/// wide, and open wide the sync note before it (the web's `CONTINUE_HEAD`:
/// the title, a flexible gap, the note, Your profile). The note takes the
/// line's room left over and ends in an ellipsis, so it never makes the row
/// taller or moves the link; only at large text sizes, where the title and
/// the link can't share the line, do the note and the link go under the
/// title (`SectionHeader`'s rule). Closed, the link sits under the lane
/// instead (`ContinueWatchingPanes`' footer), so the header is the words
/// alone. One tree in every pose: only the note and the link come and go.
struct ContinueWatchingHeader<Note: View, Link: View>: View {
    let showsLink: Bool
    @ViewBuilder let note: Note
    @ViewBuilder let link: Link

    var body: some View {
        ViewThatFits(in: .horizontal) {
            HStack(alignment: .center, spacing: Spacing.s16) {
                title
                    .fixedSize(horizontal: true, vertical: false)
                // The flexible gap, the note at its end: it asks for no width
                // of its own, so whether the line fits is the title's and the
                // link's alone (`SectionHeader`'s 8 pt spacer without a
                // note). A stack, as an empty note is no view to hold a frame.
                HStack(spacing: 0) {
                    Spacer(minLength: 0)
                    note
                }
                .frame(minWidth: Spacing.s8, idealWidth: Spacing.s8, maxWidth: .infinity)
                if showsLink {
                    link
                        .fixedSize(horizontal: true, vertical: false)
                        .recordsSnapshotFrame("continue-profile")
                }
            }
            VStack(alignment: .leading, spacing: Spacing.s8) {
                title
                if showsLink {
                    HStack(spacing: Spacing.s8) {
                        note
                        link
                            .fixedSize(horizontal: true, vertical: false)
                            .recordsSnapshotFrame("continue-profile")
                    }
                }
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .recordsSnapshotFrame("continue-head")
    }

    private var title: some View {
        Text(verbatim: "Continue watching")
            .kitFont(.title2)
            .foregroundStyle(.white)
            .lineLimit(1)
            .accessibilityAddTraits(.isHeader)
    }
}

extension ContinueWatchingHeader where Note == EmptyView {
    init(showsLink: Bool, @ViewBuilder link: () -> Link) {
        self.init(showsLink: showsLink, note: { EmptyView() }, link: link)
    }
}
