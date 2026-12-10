import Core
import SwiftUI

/// Your data's numbers (the board's `st-stats`): episodes, watched series,
/// hours and the year of the first mark, two to a row. A number whose read
/// failed shows a dash; the rest stand.
struct YourDataStats: View {
    let counts: SettingsCounts

    var body: some View {
        LazyVGrid(columns: [GridItem(.flexible(), spacing: Spacing.s8), GridItem(.flexible(), spacing: Spacing.s8)], spacing: Spacing.s8) {
            stat(counts.episodes?.formatted(), .statEpisodes)
            stat(counts.series?.formatted(), .statSeries)
            stat(counts.hours?.formatted(), .statHours)
            stat(counts.firstMarkYear.map { String($0) }, .statFirstMark)
        }
    }

    private func stat(_ value: String?, _ caption: LocalizedStringResource) -> some View {
        VStack(alignment: .leading, spacing: Spacing.s2) {
            Text(verbatim: value ?? "—")
                .kitFont(.numeral)
                .monospacedDigit()
                .foregroundStyle(.white)
                .lineLimit(1)
                .minimumScaleFactor(0.7)
            // `DataStats`'s label: `text-meta text-white/60`.
            Text(caption)
                .kitFont(.meta)
                .foregroundStyle(.white.opacity(0.6))
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(14)
        .background(.white.opacity(0.04), in: .rect(cornerRadius: 14))
        .accessibilityElement(children: .combine)
    }
}

extension SettingsCounts {
    /// The grid's skeleton: its tiles on stand-in numbers.
    static let placeholder = SettingsCounts(episodes: 4812, series: 212, hours: 2640, firstMarkYear: 2023)
}
