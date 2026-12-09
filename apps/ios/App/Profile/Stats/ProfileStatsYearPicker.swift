import Core
import SwiftUI

/// Web `YearPills` + `Sparkline` (`sidebar/YearPills.tsx`): horizontal pill row
/// (`h: 34`, `44 pt` hit target) showing up to 3 years (2 on narrow Closed) with
/// embedded `20×12` 53-stem sparklines and a `"More"` button opening `ProfileStatsYearsSheet`.
struct ProfileStatsYearPicker: View {
    let selectedYear: Int
    let isCurrentYear: Bool
    let years: [ProfileStats.YearSummary]
    var onSelectYear: (Int) -> Void
    var onOpenMore: () -> Void

    @Environment(\.pose) private var pose

    var body: some View {
        let maxDirectPills = pose == .closed ? 2 : 3
        let visibleYears = resolvedVisibleYears(limit: maxDirectPills)
        let hasMore = years.count > visibleYears.count

        ScrollView(.horizontal) {
            HStack(spacing: Spacing.s6) {
                ForEach(visibleYears) { summary in
                    yearPill(summary)
                }

                if hasMore {
                    Button(action: onOpenMore) {
                        HStack(spacing: Spacing.s4) {
                            Text("More")
                                .kitFont(.bodySm, weight: .medium)
                            GlyphIcon(glyph: .chevronDown15, size: 12)
                                .accessibilityHidden(true)
                        }
                        .foregroundStyle(.white.opacity(0.6))
                        .padding(.horizontal, Spacing.s12)
                        .frame(height: 34)
                        .overlay {
                            Capsule().strokeBorder(.white.opacity(0.18), lineWidth: 1)
                        }
                        .frame(minHeight: 44)
                        .contentShape(.capsule)
                        .padding(.vertical, -Spacing.s4)
                    }
                    .buttonStyle(.plain)
                }
            }
            .padding(.vertical, Spacing.s4)
            .padding(.horizontal, Spacing.page)
        }
        .scrollIndicators(.hidden)
        .padding(.horizontal, -Spacing.page)
    }

    private func resolvedVisibleYears(limit: Int) -> [ProfileStats.YearSummary] {
        var slice = Array(years.prefix(limit))
        if !slice.contains(where: { $0.year == selectedYear }),
           let chosen = years.first(where: { $0.year == selectedYear }) {
            if slice.isEmpty {
                slice = [chosen]
            } else {
                slice[slice.count - 1] = chosen
            }
        }
        return slice
    }

    private func yearPill(_ summary: ProfileStats.YearSummary) -> some View {
        let active = summary.year == selectedYear
        let label = summary.year == selectedYear && isCurrentYear
            ? "\(String(summary.year)) so far"
            : String(summary.year)

        return Button {
            onSelectYear(summary.year)
        } label: {
            HStack(spacing: Spacing.s6) {
                sparkline(values: summary.weeklyCounts, color: active ? Color.ink : .white)
                    .frame(width: 20, height: 12)

                Text(label)
                    .kitFont(.bodySm, weight: .medium)
                    .monospacedDigit()
                    .lineLimit(1)
                    .fixedSize(horizontal: true, vertical: false)
            }
            .foregroundStyle(active ? Color.ink : .white.opacity(0.6))
            .padding(.horizontal, 10)
            .frame(height: 34)
            .background(active ? Color.white : .clear, in: .capsule)
            .overlay {
                if !active {
                    Capsule().strokeBorder(.white.opacity(0.18), lineWidth: 1)
                }
            }
            .frame(minHeight: 44)
            .contentShape(.capsule)
            .padding(.vertical, -Spacing.s4)
        }
        .buttonStyle(.plain)
    }

    private func sparkline(values: [Int], color: Color) -> some View {
        let counts = normalized53(values)
        let peak = max(1, counts.max() ?? 1)
        return Canvas { context, size in
            let step = size.width / CGFloat(counts.count)
            let barWidth = max(0.35, step * 0.72)
            for (index, count) in counts.enumerated() {
                let fraction = CGFloat(count) / CGFloat(peak)
                let height = count > 0 ? max(2, fraction * size.height) : 1
                let rect = CGRect(
                    x: CGFloat(index) * step,
                    y: size.height - height,
                    width: barWidth,
                    height: height
                )
                context.fill(Path(rect), with: .color(color.opacity(0.6)))
            }
        }
        .accessibilityHidden(true)
    }

    private func normalized53(_ raw: [Int]) -> [Int] {
        if raw.count >= 53 { return Array(raw.prefix(53)) }
        if raw.isEmpty { return Array(repeating: 0, count: 53) }
        return raw + Array(repeating: 0, count: 53 - raw.count)
    }
}
