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
        NavigationStack {
            CirclePanelBody(me: me, inInspector: false)
                .navigationTitle(Text(verbatim: "Your circle"))
                .toolbarTitleDisplayMode(.inline)
                .sheetChrome()
                .toolbar {
                    SheetClose(action: onClose)
                }
        }
        .presentationDetents([.medium, .large])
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

private struct CirclePersonCard: View {
    let person: SeriesMe.CirclePerson

    var body: some View {
        let shape = RoundedRectangle(cornerRadius: 12)
        HStack(spacing: Spacing.s12) {
            ZStack {
                Circle()
                    .fill(.white.opacity(0.1))
                Text(person.username.prefix(1).uppercased())
                    .kitFont(.bodySm, weight: .semibold)
                    .foregroundStyle(.white.opacity(0.85))
            }
            .frame(width: 40, height: 40)
            .overlay { Circle().strokeBorder(.white.opacity(0.12), lineWidth: 1) }

            VStack(alignment: .leading, spacing: Spacing.s2) {
                HStack(spacing: Spacing.s8) {
                    Text(person.username)
                        .kitFont(.tileTitle)
                        .foregroundStyle(.white)
                        .lineLimit(1)
                    if let level = person.level, level != .unknown {
                        TasteLevelMeter(level: level)
                    }
                }
                HStack(spacing: Spacing.s8) {
                    if let level = person.level, level != .unknown {
                        Text(level.label)
                            .kitFont(.caption)
                            .foregroundStyle(.white.opacity(0.6))
                    }
                    if person.sharedCount > 0 {
                        Text(verbatim: "\(person.sharedCount) shared")
                            .kitFont(.caption)
                            .foregroundStyle(.white.opacity(0.5))
                    }
                }
                HStack(spacing: Spacing.s6) {
                    GlyphIcon(systemName: stateIcon, size: 12, textStyle: .caption, weight: .semibold)
                        .foregroundStyle(stateTint)
                        .accessibilityHidden(true)
                    Text(person.sheetState)
                        .kitFont(.caption, weight: .medium)
                        .foregroundStyle(.white.opacity(0.75))
                }
                .padding(.top, Spacing.s2)
            }
            Spacer(minLength: 0)
        }
        .padding(.horizontal, Spacing.s12)
        .padding(.vertical, Spacing.s12)
        .background(.white.opacity(0.06), in: shape)
        .overlay { shape.strokeBorder(.white.opacity(0.08), lineWidth: 0.5) }
        .accessibilityElement(children: .combine)
    }

    private var stateIcon: String {
        switch person.state {
        case .favourite: "heart.fill"
        case .stopped: "stop.circle"
        case .watching: "play.circle.fill"
        case .upToDate, .finished: "checkmark.circle.fill"
        case .wants: "bookmark.fill"
        case .unknown: "circle"
        }
    }

    private var stateTint: Color {
        switch person.state {
        case .watching: .cyan
        case .favourite: .pinkLight
        default: .white.opacity(0.6)
        }
    }
}
