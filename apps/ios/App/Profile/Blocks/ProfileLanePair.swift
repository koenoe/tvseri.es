import SwiftUI

/// Two profile lanes (the owner's three and three, a member's lanes, the
/// tail's Pick one or Watchlist and the year): side by side at the fold open
/// wide, stacked everywhere else. The web puts lanes side by side only where
/// each keeps its room (`OwnerOverview.tsx`: "a lane is never narrower than
/// a phone's"; the tail's two columns from 768). So the pair splits only
/// when the width it's given holds both panes at `minimumWidth`: in the
/// Library's detail column beside its panel it stacks; across the whole
/// window it splits at the fold. Accessibility sizes stack (DESIGN.md).
struct ProfileLanePair<Leading: View, Trailing: View>: View {
    var stackSpacing: CGFloat
    /// The pair's frames for the snapshot tests: `overview-{name}-leading`, `-trailing`.
    var name: String
    @ViewBuilder let leading: Leading
    @ViewBuilder let trailing: Trailing

    @Environment(\.leadingPane) private var leadingPane
    @Environment(\.dynamicTypeSize) private var dynamicTypeSize

    var body: some View {
        FoldPanesLayout(
            split: dynamicTypeSize.isAccessibilitySize ? nil : leadingPane,
            stackSpacing: stackSpacing,
            minimumPaneWidth: ProfileLane.minimumWidth
        ) {
            // Each pane takes the width it's given: stacked, both are the column.
            VStack(alignment: .leading, spacing: 0) { leading }
                .frame(maxWidth: .infinity, alignment: .leading)
                .recordsSnapshotFrame("overview-\(name)-leading")
            VStack(alignment: .leading, spacing: 0) { trailing }
                .frame(maxWidth: .infinity, alignment: .leading)
                .recordsSnapshotFrame("overview-\(name)-trailing")
        }
    }
}

enum ProfileLane {
    /// A lane's least width: the closed display's page column (466 less the
    /// side bar's 66 and two 32 margins), the app's phone. The fold's
    /// trailing pane open wide is 358, so the whole window still splits.
    static let minimumWidth: CGFloat = 336
}
