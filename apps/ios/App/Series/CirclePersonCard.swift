import Core
import SwiftUI

/// Matches web's `PersonRow.tsx` + `CircleSheetRow.tsx` + `LevelLine.tsx` + `RowDetail.tsx`:
/// `bg-white/[.035]` `rounded-16` card with no avatar disc — line 1 username +
/// shared count, line 2 `TasteLevelMeter` + level word in its web hex colour,
/// line 3 state glyph + state label. Tapping opens the member's profile.
struct CirclePersonCard: View {
    let person: SeriesMe.CirclePerson
    var inInspector = false
    var onDismissSheet: (() -> Void)? = nil

    @Environment(MemberNavigator.self) private var memberNavigator: MemberNavigator?
    @Environment(\.redactionReasons) private var redaction

    var body: some View {
        if inInspector {
            NavigationLink(value: MemberRoute(username: person.username)) {
                cardContent
            }
            .buttonStyle(TileButton())
        } else {
            Button {
                onDismissSheet?()
                memberNavigator?.open(MemberRoute(username: person.username))
            } label: {
                cardContent
            }
            .buttonStyle(TileButton())
        }
    }

    private var cardContent: some View {
        let shape = RoundedRectangle(cornerRadius: 16)
        return VStack(alignment: .leading, spacing: Spacing.s6) {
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
                        Text(person.sharedLine)
                            .kitFont(.caption)
                            .monospacedDigit()
                            .foregroundStyle(.white.opacity(0.6))
                            .lineLimit(1)
                    }
                }
                Spacer(minLength: 0)
                Image(systemName: "chevron.right")
                    .font(.system(size: 12, weight: .semibold))
                    .foregroundStyle(.white.opacity(0.35))
                    .accessibilityHidden(true)
            }

            HStack(spacing: Spacing.s8) {
                if let level = person.level, level != .unknown {
                    TasteLevelMeter(level: level)
                    Text(level.label)
                        .kitFont(.caption, weight: .semibold)
                        .foregroundStyle(TasteLevelTheme.resolve(level, redaction: redaction).color)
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
