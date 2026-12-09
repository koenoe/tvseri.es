import Core
import SwiftUI

/// Web `YearInShows` (`shows/`): `ProfileSectionHead("The year in series")` +
/// `SortSwitch` (`"In order watched"` / `"Most hours"`), `< md` 4-quarter switcher
/// + scrollable rows, `>= md` full 12-month Gantt timeline + legend + expand pill.
struct ProfileStatsShowsGanttSection: View {
    enum SortMode: String, CaseIterable {
        case order = "In order watched"
        case hours = "Most hours"
    }

    let shows: ProfileStats.Shows

    @Environment(\.kitWide) private var kitWide
    @State private var sortMode = SortMode.order
    @State private var selectedQuarter = 3
    @State private var expandedAll = false

    private static let quarters = ["Jan–Mar", "Apr–Jun", "Jul–Sep", "Oct–Dec"]
    private static let shortMonths = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]

    var body: some View {
        let sorted = sortedItems
        let initialCap = kitWide ? 20 : 16
        let visible = expandedAll ? sorted : Array(sorted.prefix(initialCap))
        let shape = RoundedRectangle(cornerRadius: 16)

        VStack(alignment: .leading, spacing: Spacing.s16) {
            ProfileSectionHead(
                title: "The year in series",
                count: shows.totalCount,
                trailing: {
                    if kitWide {
                        sortPicker
                            .frame(width: 248)
                    }
                }
            )

            if !kitWide {
                sortPicker
            }

            VStack(alignment: .leading, spacing: Spacing.s12) {
                if !kitWide {
                    Picker("Quarter", selection: $selectedQuarter) {
                        ForEach(0..<4, id: \.self) { index in
                            Text(Self.quarters[index]).tag(index)
                        }
                    }
                    .pickerStyle(.segmented)
                }

                if kitWide {
                    wideHeader
                } else {
                    quarterMonthsHeader
                }

                VStack(spacing: kitWide ? 4 : 0) {
                    ForEach(visible) { row in
                        if kitWide {
                            wideRow(row)
                        } else {
                            phoneRow(row)
                        }
                    }
                }

                legendRow
            }
            .padding(.horizontal, kitWide ? 10 : Spacing.s12)
            .padding(.vertical, 14)
            .background(.black.opacity(0.22), in: shape)

            if sorted.count > initialCap {
                DashedFoldPill(totalCount: sorted.count, expanded: $expandedAll)
            }
        }
    }

    private var sortPicker: some View {
        Picker("Sort", selection: $sortMode) {
            ForEach(SortMode.allCases, id: \.self) { mode in
                Text(mode.rawValue).tag(mode)
            }
        }
        .pickerStyle(.segmented)
    }

    private var wideHeader: some View {
        HStack(spacing: Spacing.s16) {
            Spacer().frame(width: 150)

            HStack(spacing: 0) {
                ForEach(Self.shortMonths, id: \.self) { month in
                    Text(month)
                        .kitFont(.caption)
                        .foregroundStyle(.white.opacity(0.6))
                        .padding(.leading, Spacing.s4)
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .overlay(alignment: .leading) {
                            Rectangle().fill(.white.opacity(0.08)).frame(width: 1)
                        }
                }
            }

            Text("HOURS")
                .kitFont(.overline)
                .foregroundStyle(.white.opacity(0.6))
                .frame(width: 56, alignment: .trailing)
        }
        .padding(.horizontal, Spacing.s8)
    }

    private var quarterMonthsHeader: some View {
        let startMonth = selectedQuarter * 3
        let labels = Array(Self.shortMonths[startMonth..<min(12, startMonth + 3)])
        return HStack(spacing: 0) {
            ForEach(labels, id: \.self) { label in
                Text(label)
                    .kitFont(.caption)
                    .foregroundStyle(.white.opacity(0.6))
                    .padding(.leading, Spacing.s6)
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .overlay(alignment: .leading) {
                        Rectangle().fill(.white.opacity(0.12)).frame(width: 1)
                    }
            }
        }
        .frame(height: 20)
    }

    private func wideRow(_ row: ProfileStats.ShowRow) -> some View {
        let route = SeriesRoute(id: row.seriesId, source: "profile-stats-shows", color: row.backdropColor)
        return NavigationLink(value: route) {
            HStack(spacing: Spacing.s16) {
                Text(row.title)
                    .kitFont(.bodySm, weight: .medium)
                    .foregroundStyle(.white.opacity(0.9))
                    .lineLimit(1)
                    .frame(width: 150, alignment: .leading)

                ganttTrack(row, weekRange: 0...51, rowHeight: 12)

                Text(row.runtimeText)
                    .kitFont(.caption)
                    .monospacedDigit()
                    .foregroundStyle(.white.opacity(0.6))
                    .frame(width: 56, alignment: .trailing)
            }
            .padding(.horizontal, Spacing.s8)
            .frame(height: 30)
            .contentShape(.rect)
        }
        .buttonStyle(TileButton())
        .seriesZoomSource(route)
    }

    private func phoneRow(_ row: ProfileStats.ShowRow) -> some View {
        let route = SeriesRoute(id: row.seriesId, source: "profile-stats-shows", color: row.backdropColor)
        let startWeek = selectedQuarter * 13
        let endWeek = min(51, startWeek + 12)

        return NavigationLink(value: route) {
            VStack(alignment: .leading, spacing: 2) {
                HStack(spacing: Spacing.s8) {
                    Text(row.title)
                        .kitFont(.bodySm, weight: .semibold)
                        .foregroundStyle(.white)
                        .lineLimit(1)

                    Spacer(minLength: 0)

                    Text(row.runtimeText)
                        .kitFont(.caption)
                        .monospacedDigit()
                        .foregroundStyle(.white.opacity(0.6))
                }

                ganttTrack(row, weekRange: startWeek...endWeek, rowHeight: 16)
            }
            .padding(.vertical, 7)
            .frame(height: 56)
            .contentShape(.rect)
        }
        .buttonStyle(TileButton())
        .seriesZoomSource(route)
    }

    private func ganttTrack(
        _ row: ProfileStats.ShowRow,
        weekRange: ClosedRange<Int>,
        rowHeight: CGFloat
    ) -> some View {
        let totalCols = CGFloat(max(1, weekRange.upperBound - weekRange.lowerBound + 1))

        return GeometryReader { proxy in
            let w = proxy.size.width
            let step = w / totalCols
            let first = max(weekRange.lowerBound, min(weekRange.upperBound, row.firstWeek))
            let last = max(first, min(weekRange.upperBound, row.lastWeek))
            let hasSpan = row.lastWeek >= weekRange.lowerBound && row.firstWeek <= weekRange.upperBound

            ZStack(alignment: .leading) {
                if hasSpan {
                    let spanX = CGFloat(first - weekRange.lowerBound) * step
                    let spanW = max(step, CGFloat(last - first + 1) * step)
                    Capsule()
                        .fill(.white.opacity(0.12))
                        .frame(width: spanW, height: kitWide ? 4 : 6)
                        .offset(x: spanX)

                    ForEach(row.activeWeeks.filter { weekRange.contains($0) }, id: \.self) { week in
                        let x = CGFloat(week - weekRange.lowerBound) * step
                        RoundedRectangle(cornerRadius: 2)
                            .fill(.white)
                            .frame(width: max(3, step - 1), height: kitWide ? 4 : 6)
                            .offset(x: x)
                    }

                    if weekRange.contains(row.lastWeek) {
                        let endX = min(w - 10, CGFloat(row.lastWeek - weekRange.lowerBound + 1) * step - 5)
                        if row.status == .finished {
                            RoundedRectangle(cornerRadius: 1)
                                .fill(.white.opacity(0.7))
                                .frame(width: 2, height: kitWide ? 12 : 14)
                                .offset(x: endX)
                        } else {
                            Circle()
                                .fill(Color.cyan)
                                .frame(width: kitWide ? 8 : 10, height: kitWide ? 8 : 10)
                                .offset(x: endX)
                        }
                    }
                }
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
        }
        .frame(height: rowHeight)
    }

    private var legendRow: some View {
        FlowLayout(spacing: Spacing.s16, lineSpacing: Spacing.s4) {
            if kitWide {
                HStack(spacing: Spacing.s6) {
                    RoundedRectangle(cornerRadius: 2).fill(.white).frame(width: 12, height: 4)
                    Text("Watched weeks")
                }
                HStack(spacing: Spacing.s6) {
                    RoundedRectangle(cornerRadius: 2).fill(.white.opacity(0.14)).frame(width: 16, height: 4)
                    Text("Run span")
                }
            }
            HStack(spacing: Spacing.s6) {
                Circle().fill(Color.cyan).frame(width: 8, height: 8)
                Text("Still watching")
            }
            HStack(spacing: Spacing.s6) {
                RoundedRectangle(cornerRadius: 1).fill(.white.opacity(0.7)).frame(width: 2, height: 12)
                Text("Finished")
            }
        }
        .kitFont(.caption)
        .foregroundStyle(.white.opacity(0.6))
        .padding(.horizontal, Spacing.s8)
        .padding(.top, Spacing.s4)
    }

    private var sortedItems: [ProfileStats.ShowRow] {
        switch sortMode {
        case .order:
            shows.items.sorted { $0.orderIndex < $1.orderIndex }
        case .hours:
            shows.items.sorted { $0.totalMinutes > $1.totalMinutes }
        }
    }
}
