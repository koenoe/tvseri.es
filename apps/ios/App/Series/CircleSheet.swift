import Core
import SwiftUI

/// The Your Circle sheet (`CircleSheet.tsx`): people you follow who have this
/// series, grouped by state (Likes it, Stopped, Watching, Up to date,
/// Finished, Wants to watch), closest taste match first within each group.
struct CircleSheet: View {
    let series: Series
    let me: SeriesMe
    let onClose: () -> Void

    @State private var detent: PresentationDetent = .medium

    var body: some View {
        let expanded = detent == .large
        NavigationStack {
            CirclePanelBody(me: me, inInspector: false, onDismissSheet: onClose)
                .background {
                    Color(ink: series.art.backdropColor)
                        .opacity(expanded ? 1 : 0)
                        .ignoresSafeArea()
                        .animation(.easeInOut(duration: 0.24), value: expanded)
                }
                .containerBackground(.clear, for: .navigation)
                .navigationTitle(Text(verbatim: "Your circle"))
                .toolbarTitleDisplayMode(.inline)
                .sheetChrome()
                .toolbar {
                    SheetClose(action: onClose)
                }
        }
        .presentationDetents([.medium, .large], selection: $detent)
        .presentationDragIndicator(.visible)
        .duoSheetPlacement()
    }
}

/// Shared scrollable body for Held Tall `CircleSheet`, Closed Duo
/// `ClosedBottomCard`, and Open Wide `SeriesWidePanels`.
struct CirclePanelBody: View {
    let me: SeriesMe
    let inInspector: Bool
    var onDismissSheet: (() -> Void)? = nil

    @Environment(\.pose) private var pose
    @Environment(\.closedCardDrag) private var closedCardDrag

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
                                    inInspector: inInspector,
                                    onDismissSheet: onDismissSheet
                                )
                            }
                        }
                    }
                }
            }
            .padding(.leading, leadingInset)
            .padding(.trailing, trailingInset)
            .padding(.bottom, Spacing.s32)
        }
        .scrollIndicators(.hidden)
        .onScrollGeometryChange(for: Bool.self) { geometry in
            geometry.contentOffset.y + geometry.contentInsets.top > 12
        } action: { _, scrolled in
            if scrolled {
                closedCardDrag?.onExpand?()
            }
        }
    }

    private var leadingInset: CGFloat {
        if inInspector { return Spacing.s24 + Spacing.s4 }
        return pose == .tall ? Spacing.s24 : Spacing.s20
    }

    private var trailingInset: CGFloat {
        if inInspector { return Spacing.s24 }
        return pose == .tall ? Spacing.s24 : Spacing.s20
    }
}
