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
        // Loading: no year lit (the ghost rows), only a flat ghost fill.
        .glidingPillFill(
            selection: selectedYear,
            shape: RoundedRectangle(cornerRadius: 14),
            fill: redaction.drawsStatsGhost ? StatsGhost.fill : .white.opacity(0.1),
            animation: reduceMotion ? nil : .spring(duration: 0.28, bounce: 0)
        )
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
                StatsSparkline(values: summary.weeklyCounts, style: .row)
                    .frame(height: 22)
                Text(summary.episodeCount.formatted())
                    .kitFont(.meta)
                    .monospacedDigit()
                    .foregroundStyle(.white.opacity(0.6))
                    .frame(minWidth: 36, alignment: .trailing)
            }
            .menuRowFrame(selected: false)
            .glidingPillTarget(id: summary.year)
        }
        .buttonStyle(.menuRow)
        .accessibilityElement(children: .combine)
        .accessibilityAddTraits(picked ? .isSelected : [])
    }
}

/// A year's name in the pills and the lists: "2026 so far" while it runs.
enum ProfileStatsYearLabel {
    static func text(_ year: Int, currentYear: Int) -> String {
        year == currentYear ? "\(String(year)) so far" : String(year)
    }
}

/// A year's 53 weeks as stems (the web's `Sparkline`): `.row` is the lists'
/// 22 pt line (white/35, a week without episodes a white/8 stub), `.pill`
/// the year pill's 20 × 12 strip in the pill's own ink. A ghost draws one
/// flat ghost strip, no year's weeks.
struct StatsSparkline: View {
    enum Style { case row, pill }

    let values: [Int]
    let style: Style

    @Environment(\.redactionReasons) private var redaction

    var body: some View {
        let counts = Self.weeks(values)
        let peak = max(1, counts.max() ?? 1)
        let ghost = redaction.drawsStatsGhost
        Canvas { context, size in
            if ghost {
                context.fill(Path(roundedRect: CGRect(origin: .zero, size: size), cornerRadius: 2), with: .color(StatsGhost.fill))
                return
            }
            let step = size.width / CGFloat(counts.count)
            for (index, count) in counts.enumerated() {
                let fraction = CGFloat(count) / CGFloat(peak)
                switch style {
                case .row:
                    let height = count > 0 ? max(2, fraction * size.height) : 2
                    let rect = CGRect(x: CGFloat(index) * step, y: size.height - height, width: max(0.5, step - 1), height: height)
                    context.fill(Path(roundedRect: rect, cornerRadius: 1), with: .color(.white.opacity(count > 0 ? 0.35 : 0.08)))
                case .pill:
                    let height = count > 0 ? max(2, fraction * size.height) : 1
                    let rect = CGRect(x: CGFloat(index) * step, y: size.height - height, width: max(0.35, step * 0.72), height: height)
                    context.fill(Path(rect), with: .color(.white.opacity(0.6)))
                }
            }
        }
        .accessibilityHidden(true)
    }

    static func weeks(_ raw: [Int]) -> [Int] {
        if raw.count >= 53 { return Array(raw.prefix(53)) }
        return raw + Array(repeating: 0, count: 53 - raw.count)
    }
}
