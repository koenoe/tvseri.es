#if DEBUG
import SwiftUI

/// TEMPORARY, Debug only: a few series on Home's placeholder, so the series
/// page can be tried before Home exists. Delete with Home's slice.
/// `-TVSOpenSeries <id>` pushes one at launch, for device screenshots.
struct TemporarySeriesList: View {
    private static let series: [(id: Int, title: String)] = [
        (136315, "The Bear"),
        (95396, "Severance"),
        (95480, "Slow Horses"),
        (153312, "Tulsa King"),
        (79744, "The Rookie"),
        (196322, "Shrinking"),
    ]

    @State private var opened: Int?

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s8) {
            Text(verbatim: "Temporary: series pages")
                .kitFont(.overline)
                .foregroundStyle(.white.opacity(0.6))
            ForEach(Self.series, id: \.id) { series in
                let route = SeriesRoute(id: series.id, source: "temporary")
                NavigationLink(value: route) {
                    Text(verbatim: series.title)
                        .kitFont(.body)
                        .foregroundStyle(.white)
                        .frame(minHeight: 44)
                }
                .seriesZoomSource(route)
            }
        }
        .navigationDestination(item: $opened) { id in
            SeriesScreen(id: id)
        }
        .task {
            let arguments = ProcessInfo.processInfo.arguments
            if let index = arguments.firstIndex(of: "-TVSOpenSeries"), arguments.indices.contains(index + 1) {
                opened = Int(arguments[index + 1])
            }
        }
    }
}
#endif
