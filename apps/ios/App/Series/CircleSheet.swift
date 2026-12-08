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
            CirclePanelBody(me: me, inInspector: false)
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
/// `ClosedBottomCard`, and Open Wide `SeriesInspector`.
struct CirclePanelBody: View {
    let me: SeriesMe
    let inInspector: Bool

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
                        Text(group.label)
                            .kitFont(.overline)
                            .textCase(.uppercase)
                            .foregroundStyle(.white.opacity(0.6))
                            .accessibilityAddTraits(.isHeader)

                        VStack(spacing: Spacing.s8) {
                            ForEach(group.people) { person in
                                CirclePersonCard(person: person)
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

/// Matches web's `PersonRow.tsx` + `CircleSheetRow.tsx` + `LevelLine.tsx` + `RowDetail.tsx`:
/// `bg-white/[.035]` `rounded-16` card with no avatar disc — line 1 username +
/// shared count, line 2 `TasteLevelMeter` + level word in its web hex colour,
/// line 3 state glyph + state label.
private struct CirclePersonCard: View {
    let person: SeriesMe.CirclePerson

    var body: some View {
        let shape = RoundedRectangle(cornerRadius: 16)
        VStack(alignment: .leading, spacing: Spacing.s6) {
            HStack(alignment: .firstTextBaseline, spacing: Spacing.s8) {
                Text(person.username)
                    .kitFont(.title3, weight: .semibold)
                    .foregroundStyle(.white)
                    .lineLimit(1)
                if person.sharedCount > 0 {
                    HStack(spacing: Spacing.s4) {
                        GlyphIcon(glyph: .tv16, size: 12)
                            .foregroundStyle(.white.opacity(0.5))
                            .accessibilityHidden(true)
                        Text(verbatim: "\(person.sharedCount) shared series")
                            .kitFont(.caption)
                            .monospacedDigit()
                            .foregroundStyle(.white.opacity(0.6))
                            .lineLimit(1)
                    }
                }
            }

            HStack(spacing: Spacing.s8) {
                if let level = person.level, level != .unknown {
                    TasteLevelMeter(level: level)
                    Text(level.label)
                        .kitFont(.caption, weight: .semibold)
                        .foregroundStyle(TasteLevelMeter.color(for: level))
                } else {
                    Text("No level yet")
                        .kitFont(.caption, weight: .semibold)
                        .foregroundStyle(.white.opacity(0.8))
                }
            }

            HStack(spacing: Spacing.s6) {
                GlyphIcon(systemName: stateIcon, size: 13, textStyle: .caption, weight: .medium)
                    .foregroundStyle(stateTint)
                    .accessibilityHidden(true)
                Text(person.sheetState)
                    .kitFont(.caption)
                    .foregroundStyle(.white.opacity(0.6))
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(.horizontal, Spacing.s16)
        .padding(.vertical, Spacing.s12 + Spacing.s2)
        .background(.white.opacity(0.035), in: shape)
        .accessibilityElement(children: .combine)
    }

    private var stateIcon: String {
        switch person.state {
        case .favourite: "heart"
        case .stopped: "stop.circle"
        case .watching: "circle.dotted.and.circle"
        case .upToDate, .finished: "checkmark"
        case .wants: "plus"
        case .unknown: "circle"
        }
    }

    private var stateTint: Color {
        switch person.state {
        case .watching: .cyan
        default: .white.opacity(0.8)
        }
    }
}
