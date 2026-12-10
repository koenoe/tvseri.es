import Artwork
import Core
import SwiftUI

/// Web `NoDateYet` (`calendar/_components/NoDateYet.tsx`): `black/22` `r-20`
/// panel grouping `Next season listed` and `Renewed, nothing listed yet` in a
/// 1-col (`< md`) / 3-col (`>= md`) grid with `DashedFoldPill` unfolding +10.
struct ProfileCalendarNoDateYet: View {
    let noDateYet: ProfileCalendar.NoDateYet

    @Environment(\.kitWide) private var kitWide
    @State private var extraRevealed = 0

    var body: some View {
        let shape = RoundedRectangle(cornerRadius: 20)
        let initialLimit = kitWide ? 5 : 2
        let listedCount = noDateYet.listed.count
        let renewedItems = noDateYet.renewed
        let remainingInitial = max(0, initialLimit - listedCount)
        let visibleRenewedCount = min(renewedItems.count, remainingInitial + extraRevealed)
        let remaining = max(0, renewedItems.count - visibleRenewedCount)

        VStack(alignment: .leading, spacing: 14) {
            headerRow

            if !noDateYet.listed.isEmpty {
                groupSection(title: "Next season listed", count: noDateYet.listed.count) {
                    tilesGrid(Array(noDateYet.listed))
                }
            }

            if visibleRenewedCount > 0 {
                groupSection(title: "Renewed, nothing listed yet", count: renewedItems.count) {
                    tilesGrid(Array(renewedItems.prefix(visibleRenewedCount)))
                }
            }

            if remaining > 0 {
                let batch = min(10, remaining)
                DashedFoldPill(title: "Show \(batch) more") {
                    withAnimation(.snappy(duration: 0.24)) {
                        extraRevealed += batch
                    }
                }
            }
        }
        .padding(.horizontal, kitWide ? Spacing.s24 : 14)
        .padding(.top, kitWide ? Spacing.s20 : Spacing.s16)
        .padding(.bottom, kitWide ? Spacing.s16 : 10)
        .background(.black.opacity(0.22), in: shape)
    }

    @ViewBuilder
    private var headerRow: some View {
        let subtitle = "Renewed, no date announced · likeliest back first"
        if kitWide {
            HStack(spacing: 10) {
                Text("No date yet")
                    .kitFont(.title3)
                    .foregroundStyle(.white)
                    .accessibilityAddTraits(.isHeader)

                BadgePill(text: noDateYet.total.formatted(), variant: .count)

                Spacer(minLength: 0)

                Text(subtitle)
                    .kitFont(.caption)
                    .foregroundStyle(.white.opacity(0.6))
                    .lineLimit(1)
            }
        } else {
            VStack(alignment: .leading, spacing: Spacing.s4) {
                HStack(spacing: 10) {
                    Text("No date yet")
                        .kitFont(.title3)
                        .foregroundStyle(.white)
                        .accessibilityAddTraits(.isHeader)

                    BadgePill(text: noDateYet.total.formatted(), variant: .count)
                }

                Text(subtitle)
                    .kitFont(.caption)
                    .foregroundStyle(.white.opacity(0.6))
            }
        }
    }

    private func groupSection<Content: View>(
        title: String,
        count: Int,
        @ViewBuilder content: () -> Content
    ) -> some View {
        VStack(alignment: .leading, spacing: Spacing.s12) {
            HStack(spacing: 10) {
                Text(title.uppercased())
                    .kitFont(.overline)
                    .foregroundStyle(.white.opacity(0.6))
                    .lineLimit(1)
                    .fixedSize(horizontal: true, vertical: false)

                Text(count.formatted())
                    .kitFont(.caption, weight: .medium)
                    .monospacedDigit()
                    .foregroundStyle(.white.opacity(0.6))
                    .fixedSize(horizontal: true, vertical: false)

                Rectangle()
                    .fill(.white.opacity(0.1))
                    .frame(minWidth: 16, maxWidth: .infinity, maxHeight: 1)
                    .accessibilityHidden(true)
            }
            .frame(height: 20)
            .padding(.horizontal, 2)

            content()
        }
    }

    private func tilesGrid(_ items: [ProfileCalendar.NoDateItem]) -> some View {
        let columns = Array(
            repeating: GridItem(.flexible(), spacing: 14, alignment: .top),
            count: kitWide ? 3 : 1
        )
        return LazyVGrid(columns: columns, spacing: 14) {
            ForEach(items) { item in
                noDateTile(item)
            }
        }
    }

    private func noDateTile(_ item: ProfileCalendar.NoDateItem) -> some View {
        let route = SeriesRoute(id: item.seriesId, source: "profile-no-date", hasAired: true)
        let shape = RoundedRectangle(cornerRadius: 20)

        return NavigationLink(value: route) {
            HStack(spacing: 14) {
                Picture(item.poster, .poster, radius: 6, title: item.title)
                    .frame(width: 40, height: 60)
                    .overlay {
                        RoundedRectangle(cornerRadius: 6)
                            .strokeBorder(.white.opacity(0.1), lineWidth: 1)
                    }

                VStack(alignment: .leading, spacing: Spacing.s4) {
                    // `NoDateTile`: body-sm 600 on a 22 line, the lines under it 18.
                    Text(item.title)
                        .kitFont(.bodySm, weight: .semibold, lineHeight: 22)
                        .foregroundStyle(.white)
                        .lineLimit(1)

                    HStack(spacing: Spacing.s6) {
                        Group {
                            if !item.estimateCode.isEmpty {
                                Text("\(Text(item.estimateCode).foregroundStyle(Color.pinkLight)) · \(item.estimateWords)")
                            } else {
                                Text(item.estimateWords)
                                    .foregroundStyle(Color.pinkLight)
                            }
                        }
                        .kitFont(.caption, weight: .medium, lineHeight: 18)
                        .foregroundStyle(.white.opacity(0.85))
                        .lineLimit(1)

                        if let confidence = item.confidence, confidence != .unknown {
                            ConfidenceMeter(confidence: confidence)
                                .foregroundStyle(Color.pinkLight)
                        }
                    }

                    if let lastAired = item.lastAiredText, !lastAired.isEmpty {
                        HStack(spacing: 5) {
                            GlyphIcon(glyph: .clock13, size: 12)
                                .accessibilityHidden(true)
                            Text(lastAired)
                                .kitFont(.caption, lineHeight: 18)
                                .monospacedDigit()
                                .lineLimit(1)
                        }
                        .foregroundStyle(.white.opacity(0.6))
                    }
                }
                .frame(maxWidth: .infinity, alignment: .leading)
            }
            .padding(14)
            .background(.white.opacity(0.04), in: shape)
        }
        .buttonStyle(TileButton())
        .seriesZoomSource(route)
    }
}
