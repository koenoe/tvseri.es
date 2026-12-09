import Core
import SwiftUI

/// Web `YearsSheet` + `YearsList`: full year selector sheet displaying
/// `year | 22 pt 53-stem sparkline | episode count` rows.
struct ProfileStatsYearsSheet: View {
    let years: [ProfileStats.YearSummary]
    let selectedYear: Int
    var asSheet = true
    var onPickYear: (Int) -> Void
    var onClose: () -> Void

    @Environment(\.closedCardDrag) private var closedCardDrag
    @State private var detent: PresentationDetent = .medium

    var body: some View {
        if asSheet {
            NavigationStack {
                yearsScroll
                    .background {
                        Color(.ground)
                            .opacity(detent == .large ? 1 : 0)
                            .ignoresSafeArea()
                            .animation(.easeInOut(duration: 0.24), value: detent == .large)
                    }
                    .containerBackground(.clear, for: .navigation)
                    .navigationTitle("Years")
                    .navigationBarTitleDisplayMode(.inline)
                    .sheetChrome()
                    .toolbar {
                        SheetClose(action: onClose)
                    }
            }
            .presentationDetents([.medium, .large], selection: $detent)
            .presentationDragIndicator(.visible)
            .duoSheetPlacement()
        } else {
            yearsScroll
        }
    }

    private var yearsScroll: some View {
        ScrollView {
            VStack(spacing: Spacing.s4) {
                ForEach(years) { summary in
                    yearRow(summary)
                }
            }
            .padding(.horizontal, Spacing.s16)
            .padding(.vertical, Spacing.s12)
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

    private func yearRow(_ summary: ProfileStats.YearSummary) -> some View {
        let active = summary.year == selectedYear
        let counts = summary.weeklyCounts.count >= 53
            ? Array(summary.weeklyCounts.prefix(53))
            : summary.weeklyCounts + Array(repeating: 0, count: max(0, 53 - summary.weeklyCounts.count))
        let peak = max(1, counts.max() ?? 1)

        return Button {
            onPickYear(summary.year)
        } label: {
            HStack(spacing: Spacing.s12) {
                Text(String(summary.year))
                    .kitFont(.body, weight: active ? .semibold : .medium)
                    .monospacedDigit()
                    .foregroundStyle(active ? Color.ink : .white)
                    .frame(width: 64, alignment: .leading)

                HStack(alignment: .bottom, spacing: 1) {
                    ForEach(Array(counts.enumerated()), id: \.offset) { _, value in
                        let height = value > 0 ? max(2, CGFloat(value) / CGFloat(peak) * 22) : 2
                        RoundedRectangle(cornerRadius: 1)
                            .fill(active ? Color.ink.opacity(value > 0 ? 0.45 : 0.14) : .white.opacity(value > 0 ? 0.35 : 0.08))
                            .frame(maxWidth: .infinity)
                            .frame(height: height)
                    }
                }
                .frame(height: 22, alignment: .bottom)

                Text(summary.episodeCount.formatted())
                    .kitFont(.bodySm)
                    .monospacedDigit()
                    .foregroundStyle(active ? Color.ink.opacity(0.65) : .white.opacity(0.6))
                    .frame(width: 48, alignment: .trailing)
            }
            .padding(.horizontal, Spacing.s12)
            .frame(minHeight: 46)
            .background(active ? Color.white : .white.opacity(0.04), in: .rect(cornerRadius: 10))
            .contentShape(.rect(cornerRadius: 10))
        }
        .buttonStyle(.plain)
    }
}
