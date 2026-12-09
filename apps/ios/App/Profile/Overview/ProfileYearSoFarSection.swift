import Core
import SwiftUI

/// Web `YearSoFar` (`sidebar/YearSoFar.tsx` + `WeekBars.tsx` + `BarTip.tsx`):
/// `56 pt` weekly sparkline (`4..56 pt` heights, current week `#00ffff`, drag
/// scrub tooltip) paired with the summary sentence.
struct ProfileYearSoFarSection: View {
    let yearSoFar: ProfileOverview.YearSoFar
    let isOwner: Bool
    var onOpenStats: () -> Void = {}

    @State private var selectedWeek: Int?

    var body: some View {
        let weeks = resolvedWeeks
        let peak = max(1, weeks.max() ?? 1)
        let currentIdx = resolvedCurrentIndex(count: weeks.count)

        VStack(alignment: .leading, spacing: Spacing.s16) {
            ProfileSectionHead(
                title: "\(yearSoFar.year) so far",
                size: .side,
                trailing: {
                    ProfileHeadLink(title: "Stats", action: onOpenStats)
                }
            )

            weekBars(weeks: weeks, peak: peak, currentIndex: currentIdx)

            summaryText
        }
    }

    private var resolvedWeeks: [Int] {
        if !yearSoFar.hasEpisodes || yearSoFar.weeks.isEmpty {
            return Array(repeating: 0, count: 52)
        }
        return Array(yearSoFar.weeks.prefix(53))
    }

    private func resolvedCurrentIndex(count: Int) -> Int {
        guard count > 0 else { return 0 }
        if let idx = yearSoFar.currentWeekIndex, (0..<count).contains(idx) {
            return idx
        }
        return count - 1
    }

    private func weekBars(weeks: [Int], peak: Int, currentIndex: Int) -> some View {
        let count = max(1, weeks.count)

        return GeometryReader { proxy in
            let totalWidth = proxy.size.width

            ZStack(alignment: .topLeading) {
                HStack(alignment: .bottom, spacing: Spacing.s2) {
                    ForEach(Array(weeks.enumerated()), id: \.offset) { index, value in
                        let isCurrent = index == currentIndex
                        let isSelected = selectedWeek == index
                        let barHeight: CGFloat = yearSoFar.hasEpisodes && value > 0
                            ? max(4, CGFloat(value) / CGFloat(peak) * 56)
                            : 4
                        let barColor: Color = if isSelected {
                            .white
                        } else if isCurrent {
                            .cyan
                        } else {
                            .white.opacity(yearSoFar.hasEpisodes ? 0.22 : 0.10)
                        }

                        RoundedRectangle(cornerRadius: 2)
                            .fill(barColor)
                            .frame(maxWidth: .infinity)
                            .frame(height: barHeight)
                    }
                }
                .frame(height: 56, alignment: .bottom)
                .contentShape(.rect)
                .gesture(
                    DragGesture(minimumDistance: 0)
                        .onChanged { value in
                            guard yearSoFar.hasEpisodes, totalWidth > 0 else { return }
                            let fraction = max(0, min(0.999, value.location.x / totalWidth))
                            selectedWeek = Int(fraction * CGFloat(count))
                        }
                        .onEnded { _ in
                            selectedWeek = nil
                        }
                )

                if let active = selectedWeek, (0..<count).contains(active) {
                    barTooltip(
                        count: weeks[active],
                        weekNumber: active + 1,
                        isCurrent: active == currentIndex,
                        totalWidth: totalWidth,
                        index: active,
                        totalBars: count
                    )
                }
            }
        }
        .frame(height: 56)
    }

    private func barTooltip(
        count: Int,
        weekNumber: Int,
        isCurrent: Bool,
        totalWidth: CGFloat,
        index: Int,
        totalBars: Int
    ) -> some View {
        let epText = "\(count) \(count == 1 ? "episode" : "episodes")"
        let sub = isCurrent ? "This week" : "Week \(weekNumber)"
        let centerX = totalWidth * (CGFloat(index) + 0.5) / CGFloat(max(1, totalBars))
        let clampedX = max(56, min(totalWidth - 56, centerX))

        return VStack(alignment: .leading, spacing: 2) {
            Text(epText)
                .kitFont(.caption, weight: .medium)
                .monospacedDigit()
                .foregroundStyle(.white)
            Text(sub)
                .kitFont(.caption)
                .foregroundStyle(.white.opacity(0.6))
        }
        .padding(.horizontal, 10)
        .padding(.vertical, Spacing.s6)
        .background(
            Color(.sRGB, red: 15 / 255, green: 20 / 255, blue: 20 / 255, opacity: 0.94),
            in: .rect(cornerRadius: 8)
        )
        .overlay {
            RoundedRectangle(cornerRadius: 8)
                .strokeBorder(.white.opacity(0.08), lineWidth: 1)
        }
        .shadow(color: .black.opacity(0.7), radius: 10, y: 4)
        .position(x: clampedX, y: -24)
        .allowsHitTesting(false)
    }

    @ViewBuilder
    private var summaryText: some View {
        if let sentence = yearSoFar.sentence, !sentence.isEmpty {
            Text(sentence)
                .kitFont(.bodySm)
                .foregroundStyle(.white.opacity(0.6))
        } else if isOwner {
            Text("Your year starts with your first episode.")
                .kitFont(.bodySm)
                .foregroundStyle(.white.opacity(0.6))
        }
    }
}
