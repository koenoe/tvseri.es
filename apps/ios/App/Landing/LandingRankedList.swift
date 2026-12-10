import Core
import SwiftUI

/// A bounded numbered list (the web's `RankedList`), with its own head.
/// Closed and held tall: the name, five rows at a time (place, title, year
/// and network) and "Show 6 to 10 of 50" until the last. Open wide: the
/// name, the star and the subtitle on its line, "1–10 of 50" and the
/// arrows at its end; ten a page, two columns of five, 48 apart.
struct LandingRankedList: View {
    let section: Landing.Section
    let source: String

    @Environment(\.pose) private var pose
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var shown = Self.step
    @State private var page = 0

    static let step = 5
    static let pageSize = 10

    private var items: [Landing.RankedItem] { section.ranked }

    var body: some View {
        let wide = pose == .wide
        VStack(alignment: .leading, spacing: Spacing.s24) {
            head(wide: wide)
                .recordsSnapshotFrame("lead-\(section.id)-head")
                .padding(.horizontal, Spacing.page)
            Group {
                if wide {
                    let start = page * Self.pageSize
                    let rows = Array(items.dropFirst(start).prefix(Self.pageSize))
                    HStack(alignment: .top, spacing: 48) {
                        column(Array(rows.prefix(Self.step)), wide: true)
                        column(Array(rows.dropFirst(Self.step)), wide: true)
                    }
                    .id(page)
                    .transition(.opacity)
                } else {
                    VStack(alignment: .leading, spacing: Spacing.s16) {
                        column(Array(items.prefix(shown)), wide: false)
                            .padding(.horizontal, -Spacing.s8)
                        if shown < items.count {
                            Button {
                                withAnimation(reduceMotion ? nil : .snappy) { shown += Self.step }
                            } label: {
                                CapsuleLabel(
                                    verbatim: String(localized: .landingShowMore(shown + 1, min(shown + Self.step, items.count), items.count)),
                                    glyph: .chevronDown16
                                )
                            }
                            .buttonStyle(.borderedCapsule())
                            .padding(.horizontal, Spacing.s8)
                        }
                    }
                }
            }
            .padding(.horizontal, Spacing.page)
        }
    }

    @ViewBuilder private func head(wide: Bool) -> some View {
        HStack(alignment: .center, spacing: Spacing.s20) {
            Text(verbatim: section.title.text(wide: wide))
                .kitFont(.title2)
                .foregroundStyle(.white)
                .lineLimit(1)
                .accessibilityAddTraits(.isHeader)
                .layoutPriority(1)
            if wide, !section.subtitle.isEmpty {
                HStack(spacing: Spacing.iconGap) {
                    if let glyph = section.icon?.glyph {
                        GlyphIcon(glyph: glyph, size: 14, textStyle: .footnote)
                            .accessibilityHidden(true)
                    }
                    Text(verbatim: section.subtitle)
                        .kitFont(.bodySm)
                        .lineLimit(1)
                }
                .foregroundStyle(.white.opacity(0.6))
            }
            Spacer(minLength: 0)
            if wide, items.count > Self.pageSize {
                let pages = (items.count + Self.pageSize - 1) / Self.pageSize
                Text(verbatim: "\(page * Self.pageSize + 1)–\(min((page + 1) * Self.pageSize, items.count)) of \(items.count)")
                    .kitFont(.bodySm)
                    .monospacedDigit()
                    .foregroundStyle(.white.opacity(0.6))
                HStack(spacing: Spacing.s8) {
                    arrow(.chevronLeft16, label: "Previous", enabled: page > 0) { page -= 1 }
                    arrow(.chevronRight16, label: "Next", enabled: page < pages - 1) { page += 1 }
                }
            }
        }
    }

    private func arrow(_ glyph: Glyph, label: String, enabled: Bool, action: @escaping () -> Void) -> some View {
        Button {
            withAnimation(reduceMotion ? nil : .easeOut(duration: 0.2)) { action() }
        } label: {
            GlyphIcon(glyph: glyph, size: 16)
                .frame(width: 40, height: 40)
                .overlay(Circle().strokeBorder(.white.opacity(0.2), lineWidth: 2))
                .contentShape(.circle)
        }
        .buttonStyle(.plain)
        .foregroundStyle(.white.opacity(enabled ? 0.8 : 0.3))
        .disabled(!enabled)
        .frame(minWidth: 44, minHeight: 44)
        .accessibilityLabel(Text(verbatim: label))
    }

    private func column(_ rows: [Landing.RankedItem], wide: Bool) -> some View {
        VStack(spacing: wide ? Spacing.s4 : 0) {
            ForEach(rows) { item in
                RankedPlace(item: item, source: source, wide: wide)
            }
        }
        .frame(maxWidth: .infinity, alignment: .top)
    }
}

/// A place: 48 wide open wide (32 closed), the number in title3 white/60
/// at its right; the title (body, body-sm closed) and year and network.
private struct RankedPlace: View {
    let item: Landing.RankedItem
    let source: String
    let wide: Bool

    var body: some View {
        let route = SeriesRoute(id: item.id, source: source)
        NavigationLink(value: route) {
            HStack(alignment: .firstTextBaseline, spacing: wide ? Spacing.s16 : Spacing.s12) {
                Text(item.rank.formatted())
                    .kitFont(.title3)
                    .monospacedDigit()
                    .foregroundStyle(.white.opacity(0.6))
                    .frame(width: wide ? 48 : 32, alignment: .trailing)
                VStack(alignment: .leading, spacing: wide ? Spacing.s8 : Spacing.s4) {
                    Text(verbatim: item.title)
                        .kitFont(wide ? .body : .bodySm, weight: .semibold)
                        .foregroundStyle(.white)
                        .lineLimit(1)
                    MetaRow(items: facts)
                }
                .frame(maxWidth: .infinity, alignment: .leading)
            }
            .padding(.horizontal, wide ? Spacing.s16 : Spacing.s8)
            .padding(.vertical, wide ? Spacing.s12 : 10)
            .contentShape(.rect(cornerRadius: 12))
        }
        .buttonStyle(.plain)
        .accessibilityLabel(Text(verbatim: "\(item.rank). \(item.title)"))
        .accessibilityValue(Text(verbatim: [item.year, item.network].filter { !$0.isEmpty }.joined(separator: ", ")))
    }

    private var facts: [MetaItem] {
        var items: [MetaItem] = []
        if !item.year.isEmpty { items.append(MetaItem(text: item.year, glyph: .calendar13)) }
        if !item.network.isEmpty { items.append(MetaItem(text: item.network, glyph: .variantTv13)) }
        return items
    }
}
