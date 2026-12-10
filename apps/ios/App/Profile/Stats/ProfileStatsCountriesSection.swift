import Core
import SwiftUI

/// Web `WhereFrom` (`map/WhereFrom.tsx` + `WorldMap.tsx`, Open Wide `kitWide` only):
/// renders all 136×84 `WorldDots` dots on a SwiftUI `Canvas` with country intensity
/// shading beside the top 6 ranked country rows and `"and N more"`.
struct ProfileStatsCountriesSection: View {
    let countries: ProfileStats.Countries

    @Environment(\.redactionReasons) private var redaction

    var body: some View {
        let items = countries.items
        let listed = Array(items.prefix(6))
        let more = max(0, items.count - listed.count)
        let alphaByCode = Dictionary(
            items.compactMap { item -> (String, Double)? in
                guard !item.code.isEmpty else { return nil }
                let maxCount = items.first?.count ?? 1
                return (item.code, WorldDots.countryAlpha(count: item.count, max: maxCount))
            },
            uniquingKeysWith: { first, _ in first }
        )

        ProfileLaneCard(title: "Where the series are from", dotColor: .white, count: countries.totalCount) {
            HStack(alignment: .center, spacing: Spacing.s16) {
                worldMapCanvas(alphaByCode: alphaByCode)
                    .recordsSnapshotFrame("chart-map")
                    .aspectRatio(WorldDots.width / WorldDots.height, contentMode: .fit)
                    .frame(maxWidth: 560)

                VStack(alignment: .leading, spacing: 0) {
                    ForEach(listed) { row in
                        HStack(spacing: Spacing.s12) {
                            Text(row.name)
                                .kitFont(.bodySm)
                                .foregroundStyle(.white.opacity(0.8))
                                .lineLimit(1)
                            Spacer(minLength: 0)
                            Text(row.count.formatted())
                                .kitFont(.bodySm)
                                .monospacedDigit()
                                .foregroundStyle(.white.opacity(0.6))
                        }
                        .padding(.horizontal, Spacing.s6)
                        .padding(.top, 9)
                        .padding(.bottom, Spacing.s8)
                        .overlay(alignment: .top) {
                            Rectangle().fill(.white.opacity(0.06)).frame(height: 1)
                        }
                    }

                    if more > 0 {
                        Text("and \(more) more")
                            .kitFont(.caption)
                            .foregroundStyle(.white.opacity(0.6))
                            .padding(.horizontal, Spacing.s6)
                            .padding(.top, Spacing.s8)
                    }
                }
                .frame(width: 184)
            }
        }
    }

    private func worldMapCanvas(alphaByCode: [String: Double]) -> some View {
        // Loading: every dot the ghost fill, no country lit.
        let ghost = redaction.drawsStatsGhost
        return Canvas { context, size in
            let scaleX = size.width / WorldDots.width
            let scaleY = size.height / WorldDots.height
            let radius = 1.3 * min(scaleX, scaleY)
            let diameter = radius * 2
            var pathsByBucket: [Int: Path] = [:]

            for dot in WorldDots.allDots {
                let cx = dot.x * scaleX
                let cy = dot.y * scaleY
                let rect = CGRect(x: cx - radius, y: cy - radius, width: diameter, height: diameter)
                let alpha = ghost ? 0.05 : dot.code.flatMap { alphaByCode[$0] } ?? 0.10
                let bucket = Int((alpha * 100).rounded())
                pathsByBucket[bucket, default: Path()].addEllipse(in: rect)
            }

            for bucket in pathsByBucket.keys.sorted() {
                if let path = pathsByBucket[bucket] {
                    context.fill(path, with: .color(.white.opacity(Double(bucket) / 100.0)))
                }
            }
        }
        .accessibilityLabel("Countries the series are from")
    }
}
