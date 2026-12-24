import Core
import SwiftUI

/// The web's `YearsList` (`stats/_components/sidebar/YearsList.tsx`) in the
/// years sheet, whole: per year its label ("2026 so far"), its 53 weeks as a
/// 22 pt sparkline and its episode count, the picked year on white/10
/// gliding to the next pick.
struct ProfileStatsYearsList: View {
    let years: [ProfileStats.YearSummary]
    let selectedYear: Int
    let currentYear: Int
    var onPick: (Int) -> Void

    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @Environment(\.redactionReasons) private var redaction

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s2) {
            ForEach(years) { summary in
                row(summary)
            }
        }
        // One fill that glides to the next pick, never a fade between two.
        // Loading: no year lit (the ghost rows), only a flat ghost fill.
        .backgroundPreferenceValue(PickedRow.self) { row in
            GeometryReader { proxy in
                if let row {
                    let rect = proxy[row]
                    RoundedRectangle(cornerRadius: 14)
                        .fill(redaction.isGhost ? StatsGhost.fill : .white.opacity(0.1))
                        .frame(width: rect.width, height: rect.height)
                        .offset(x: rect.minX, y: rect.minY)
                        .animation(reduceMotion ? nil : .spring(duration: 0.28, bounce: 0), value: selectedYear)
                }
            }
            .allowsHitTesting(false)
            .accessibilityHidden(true)
        }
    }

    private func row(_ summary: ProfileStats.YearSummary) -> some View {
        let picked = summary.year == selectedYear
        return Button {
            onPick(summary.year)
        } label: {
            HStack(spacing: Spacing.s12) {
                Text(ProfileStatsYearLabel.text(summary.year, currentYear: currentYear))
                    .kitFont(.bodySm, weight: .semibold)
                    .monospacedDigit()
                    .foregroundStyle(.white)
                    .lineLimit(1)
                    .fixedSize(horizontal: true, vertical: false)
                    .frame(minWidth: 92, alignment: .leading)
                StatsSparkline(values: summary.weeklyCounts)
                    .frame(height: 22)
                Text(summary.episodeCount.formatted())
                    .kitFont(.meta)
                    .monospacedDigit()
                    .foregroundStyle(.white.opacity(0.6))
                    .frame(minWidth: 36, alignment: .trailing)
            }
            .menuRowFrame(selected: false)
            .anchorPreference(key: PickedRow.self, value: .bounds) { picked ? $0 : nil }
        }
        .buttonStyle(.menuRow)
        .accessibilityElement(children: .combine)
        .accessibilityAddTraits(picked ? .isSelected : [])
    }
}

/// The picked year's row, for the fill behind it.
private nonisolated struct PickedRow: PreferenceKey {
    static var defaultValue: Anchor<CGRect>? { nil }

    static func reduce(value: inout Anchor<CGRect>?, nextValue: () -> Anchor<CGRect>?) {
        value = value ?? nextValue()
    }
}

/// A year's name in the pills and the lists: "2026 so far" while it runs.
enum ProfileStatsYearLabel {
    static func text(_ year: Int, currentYear: Int) -> String {
        year == currentYear ? "\(String(year)) so far" : String(year)
    }
}

/// A year's 53 weeks as stems (the web's `Sparkline`): white/35, a week
/// without episodes a white/8 stub. A ghost draws one flat ghost strip, no
/// year's weeks.
private struct StatsSparkline: View {
    let values: [Int]

    @Environment(\.redactionReasons) private var redaction

    var body: some View {
        let counts = values.padded(to: StatsTimelineMath.weeksCount)
        let peak = max(1, counts.max() ?? 1)
        let ghost = redaction.isGhost
        Canvas { context, size in
            if ghost {
                context.fill(Path(roundedRect: CGRect(origin: .zero, size: size), cornerRadius: 2), with: .color(StatsGhost.fill))
                return
            }
            let step = size.width / CGFloat(counts.count)
            for (index, count) in counts.enumerated() {
                let height = count > 0 ? max(2, CGFloat(count) / CGFloat(peak) * size.height) : 2
                let rect = CGRect(x: CGFloat(index) * step, y: size.height - height, width: max(0.5, step - 1), height: height)
                context.fill(Path(roundedRect: rect, cornerRadius: 1), with: .color(.white.opacity(count > 0 ? 0.35 : 0.08)))
            }
        }
        .accessibilityHidden(true)
    }
}
