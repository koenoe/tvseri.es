import Core
import SwiftUI

/// Web `MonthHeader` (`history/_components/MonthHeader.tsx`):
/// `< md` wraps `month.summary` onto line 2 beside trailing `Came from` and `Jump`
/// pills (`h: 30`); `>= md` renders a single horizontal row with a `2 pt white/8` rule.
struct ProfileHistoryMonthHeader: View {
    let title: String
    let summary: String
    let hasActiveSource: Bool
    let hasSources: Bool
    let hasJump: Bool
    var onOpenCameFrom: () -> Void
    var onOpenJump: () -> Void

    @Environment(\.kitWide) private var kitWide

    var body: some View {
        if kitWide {
            HStack(alignment: .center, spacing: 14) {
                Text(title)
                    .kitFont(.title3)
                    .foregroundStyle(.white)
                    .lineLimit(1)
                    .fixedSize(horizontal: true, vertical: false)

                RoundedRectangle(cornerRadius: 2)
                    .fill(.white.opacity(0.08))
                    .frame(minWidth: 16, maxWidth: .infinity, maxHeight: 2)
                    .accessibilityHidden(true)

                Text(summary)
                    .kitFont(.meta)
                    .monospacedDigit()
                    .foregroundStyle(.white.opacity(0.6))
                    .lineLimit(1)
                    .fixedSize(horizontal: true, vertical: false)

                pills
            }
            .padding(.vertical, Spacing.s12)
        } else {
            ViewThatFits(in: .horizontal) {
                VStack(alignment: .leading, spacing: 2) {
                    HStack(alignment: .center, spacing: 10) {
                        Text(title)
                            .kitFont(.body, weight: .semibold)
                            .foregroundStyle(.white)
                            .lineLimit(1)
                            .fixedSize(horizontal: true, vertical: false)

                        Spacer(minLength: Spacing.s8)

                        pills
                    }

                    summaryText
                        .fixedSize(horizontal: true, vertical: false)
                }

                VStack(alignment: .leading, spacing: Spacing.s6) {
                    Text(title)
                        .kitFont(.body, weight: .semibold)
                        .foregroundStyle(.white)
                        .lineLimit(1)

                    HStack(alignment: .center, spacing: Spacing.s8) {
                        summaryText
                            .fixedSize(horizontal: true, vertical: false)
                        Spacer(minLength: Spacing.s4)
                        pills
                    }
                }

                VStack(alignment: .leading, spacing: Spacing.s6) {
                    Text(title)
                        .kitFont(.body, weight: .semibold)
                        .foregroundStyle(.white)
                        .lineLimit(1)

                    summaryText

                    pills
                        .padding(.top, Spacing.s2)
                }
            }
            .padding(.vertical, 10)
        }
    }

    private var summaryText: some View {
        Text(summary)
            .kitFont(.meta)
            .monospacedDigit()
            .foregroundStyle(.white.opacity(0.6))
            .lineLimit(1)
    }

    @ViewBuilder
    private var pills: some View {
        if hasSources || hasJump {
            HStack(spacing: Spacing.s8) {
                if hasSources {
                    Button(action: onOpenCameFrom) {
                        Text("Came from")
                            .kitFont(.meta, weight: .medium)
                            .lineLimit(1)
                            .fixedSize(horizontal: true, vertical: false)
                            .foregroundStyle(hasActiveSource ? Color.ink : .white.opacity(0.8))
                            .padding(.horizontal, Spacing.s12)
                            .frame(height: 30)
                            .background(hasActiveSource ? Color.white : .white.opacity(0.06), in: .capsule)
                            .frame(minHeight: 44)
                            .contentShape(.capsule)
                            .padding(.vertical, -Spacing.s8)
                    }
                    .buttonStyle(.plain)
                }

                if hasJump {
                    Button(action: onOpenJump) {
                        HStack(spacing: Spacing.s6) {
                            GlyphIcon(glyph: .calendar13, size: 13)
                                .accessibilityHidden(true)
                            Text("Jump")
                                .kitFont(.meta, weight: .medium)
                                .lineLimit(1)
                                .fixedSize(horizontal: true, vertical: false)
                        }
                        .foregroundStyle(.white.opacity(0.8))
                        .padding(.leading, 10)
                        .padding(.trailing, Spacing.s12)
                        .frame(height: 30)
                        .background(.white.opacity(0.06), in: .capsule)
                        .frame(minHeight: 44)
                        .contentShape(.capsule)
                        .padding(.vertical, -Spacing.s8)
                    }
                    .buttonStyle(.plain)
                }
            }
        }
    }
}
