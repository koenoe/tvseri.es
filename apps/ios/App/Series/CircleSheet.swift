import Core
import SwiftUI

/// The Your Circle sheet (`CircleSheet.tsx`): people you follow who have this
/// series, grouped by state (Likes it, Stopped, Watching, Up to date,
/// Finished, Wants to watch), closest taste match first within each group.
struct CircleSheet: View {
    let series: Series
    let me: SeriesMe
    let onClose: () -> Void

    var body: some View {
        ExpandingSheet(title: Text(verbatim: "Your circle"), ground: Color(ink: series.art.backdropColor), onClose: onClose) {
            CirclePanelBody(me: me, inInspector: false, onDismissSheet: onClose)
        }
    }
}

/// Shared scrollable body for Held Tall `CircleSheet`, Closed Duo
/// `ClosedBottomCard`, and Open Wide `SeriesWidePanels`.
struct CirclePanelBody: View {
    let me: SeriesMe
    let inInspector: Bool
    var onDismissSheet: (() -> Void)? = nil

    @Environment(\.pose) private var pose

    var body: some View {
        let groups = me.circleGroups
        ScrollView {
            VStack(alignment: .leading, spacing: Spacing.s20) {
                Text("People you follow, closest taste match first")
                    .kitFont(.caption)
                    .foregroundStyle(.white.opacity(0.6))
                    .padding(.top, Spacing.s12)

                ForEach(groups, id: \.state) { group in
                    VStack(alignment: .leading, spacing: Spacing.s8) {
                        // `SHEET_SECTION_TITLE`: `text-overline text-white/80`.
                        Text(group.label)
                            .kitFont(.overline)
                            .textCase(.uppercase)
                            .foregroundStyle(.white.opacity(0.8))
                            .accessibilityAddTraits(.isHeader)

                        VStack(spacing: Spacing.s8) {
                            ForEach(group.people) { person in
                                CirclePersonCard(
                                    person: person,
                                    onDismissSheet: onDismissSheet
                                )
                            }
                        }
                    }
                }
            }
            .padding(pose.panelInsets(inInspector: inInspector))
            .padding(.bottom, Spacing.s32)
        }
        .scrollIndicators(.hidden)
        .expandsClosedCard()
    }
}
