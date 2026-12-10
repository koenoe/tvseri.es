import Core
import SwiftUI

/// The web's Series (`ShowsList`): the count of the chosen filter, the
/// filter pills (the app's one `PillRail`), six rows then "Show all 67
/// series" unfolding in place, and "As himself" folded under its own
/// toggle. Open wide the rows run in two columns, one per pane (the web's
/// desktop form), the fold as the gutter.
struct PersonSeriesList: View {
    let personID: Int
    let list: PersonPage.SeriesList
    let me: PersonMe?
    @Binding var filter: PersonPage.Filter.ID
    @Binding var unfolded: Bool
    let retry: () async -> Void

    @Environment(\.pose) private var pose
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    var body: some View {
        let chosen = list.filters.first { $0.id == filter } ?? list.filters.first
        let rows = list.rows(for: chosen?.id ?? .all)
        let folds = !unfolded && folds(chosen, rows: rows.count)
        let shown = folds ? Array(rows.prefix(list.preview)) : rows
        VStack(alignment: .leading, spacing: Spacing.s16) {
            SectionHeader(title: .personSeries, count: chosen.map { "\($0.count)" })
            if list.state == .failed {
                SectionFailedSlot(title: String(localized: .personSeries), height: 61 * 6, retry: retry)
            } else {
                if list.filters.count > 1 {
                    PillRail(
                        pills: list.filters.map { PillRail<PersonPage.Filter.ID>.Pill(id: $0.id, label: $0.label) },
                        selection: chosen?.id ?? .all,
                        label: String(localized: .personSeriesFilters)
                    ) { next in
                        filter = next
                    }
                }
                // What's still to come, above the list, open wide only (the
                // web's desktop group; Career shows it on phones).
                if pose == .wide, !list.upcoming.isEmpty {
                    VStack(alignment: .leading, spacing: Spacing.s6) {
                        Text(.personUpcoming)
                            .kitFont(.overline)
                            .textCase(.uppercase)
                            .foregroundStyle(.white.opacity(0.8))
                            .accessibilityAddTraits(.isHeader)
                        PersonShowRows(rows: list.upcoming, me: me, source: "person-series")
                    }
                }
                PersonShowRows(rows: shown, me: me, source: "person-series")
                if folds, let chosen {
                    ShowAllButton(title: chosen.showAll) {
                        withAnimation(reduceMotion ? nil : .snappy) { unfolded = true }
                    }
                }
                if let selfLine = list.selfLine {
                    SelfCreditsFold(personID: personID, line: selfLine, me: me)
                }
            }
        }
    }

    /// The app's fold rule from the server (`lib/fold`): everywhere, only on
    /// a phone (closed), or never.
    private func folds(_ filter: PersonPage.Filter?, rows: Int) -> Bool {
        guard let filter, rows > list.preview else { return false }
        switch filter.fold {
        case .all: return true
        case .phone: return pose == .closed
        case .none, .unknown: return false
        }
    }
}

/// The rows, in one column; open wide in two, one per pane.
private struct PersonShowRows: View {
    let rows: [PersonPage.ShowRow]
    let me: PersonMe?
    let source: String

    @Environment(\.leadingPane) private var leadingPane
    /// Whether the list's own width leaves the second column a phone's
    /// width: the split is the window's fold, but a page in the Library's
    /// detail column is narrower than the window. Nil before the first
    /// measure. Only the answer is kept: one body per flip, not per point.
    @State private var fitsTwo: Bool?

    var body: some View {
        Group {
            if let split {
                HStack(alignment: .top, spacing: Spacing.foldGap) {
                    column(rows.enumerated().filter { $0.offset.isMultiple(of: 2) }.map(\.element))
                        .frame(width: split)
                    column(rows.enumerated().filter { !$0.offset.isMultiple(of: 2) }.map(\.element))
                }
            } else {
                column(rows)
            }
        }
        .onGeometryChange(for: Bool.self) { [leadingPane, minimum = ProfileLane.minimumWidth] geometry in
            guard let leadingPane else { return true }
            return geometry.size.width - leadingPane - Spacing.foldGap >= minimum
        } action: { fitsTwo = $0 }
    }

    /// The window's split where the second column keeps a phone's width
    /// (`ProfileLane.minimumWidth`, as `FoldPanes`); one column otherwise
    /// (beside the Library's sidebar it would be ~180 wide).
    private var split: CGFloat? {
        guard let leadingPane else { return nil }
        return fitsTwo == false ? nil : leadingPane
    }

    private func column(_ rows: [PersonPage.ShowRow]) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            ForEach(rows) { row in
                PersonShowRow(row: row, credit: me?.credit(row.id), source: source)
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }
}

/// One series: the name and its years, then the meta row (the part, the
/// job, the episodes or when it comes, the viewer's mark); 61 tall under a
/// white/6 rule. Opens the series; a long press gives its menu.
private struct PersonShowRow: View {
    let row: PersonPage.ShowRow
    let credit: PersonMe.Credit?
    let source: String

    var body: some View {
        let route = SeriesRoute(id: row.id, source: source, hasAired: row.when == nil)
        NavigationLink(value: route) {
            VStack(alignment: .leading, spacing: 0) {
                HStack(alignment: .firstTextBaseline, spacing: Spacing.s8 + Spacing.s2) {
                    Text(verbatim: row.name)
                        .kitFont(.bodySm, weight: .semibold)
                        .foregroundStyle(.white)
                        .lineLimit(1)
                    Spacer(minLength: 0)
                    Text(verbatim: row.years)
                        .kitFont(.caption)
                        .monospacedDigit()
                        .foregroundStyle(.white.opacity(0.6))
                        .fixedSize()
                }
                meta
            }
            .frame(maxWidth: .infinity, minHeight: 61, alignment: .leading)
            .overlay(alignment: .top) {
                Rectangle().fill(.white.opacity(0.06)).frame(height: 1)
            }
            .contentShape(.rect)
        }
        .buttonStyle(TileButton())
        .seriesZoomSource(route)
        .seriesContextMenu(for: row.id, in: .rect(cornerRadius: 8))
    }

    /// The part and the job share what's left, never the episodes or the mark.
    private var meta: some View {
        HStack(spacing: Spacing.s12) {
            if !row.crewOnly, !row.role.isEmpty {
                MetaItem(text: row.role, glyph: row.voice ? .mic13 : .user13)
                    .layoutPriority(0)
            }
            if !row.crew.isEmpty {
                MetaItem(text: row.crew, glyph: .film13)
            }
            if let when = row.when {
                MetaItem(text: when, glyph: .clock13, color: .pinkLight)
                    .fixedSize()
                    .layoutPriority(2)
            } else if let episodes = row.episodes {
                MetaItem(text: episodes, glyph: .season13)
                    .fixedSize()
                    .layoutPriority(2)
            }
            if let credit {
                MetaItem(text: credit.short, glyph: credit.complete ? .check13 : .eye13, color: .white)
                    .fixedSize()
                    .layoutPriority(3)
            }
        }
        .lineLimit(1)
    }
}

/// "Show all 67 series": 48 tall, 12 round, white/5 (the web's `allbar`).
private struct ShowAllButton: View {
    let title: String
    let action: () -> Void

    var body: some View {
        Button(action: action) {
            HStack(spacing: Spacing.s8) {
                Text(verbatim: title)
                    .kitFont(.bodySm, weight: .medium)
                GlyphIcon(glyph: .chevronDown15, size: 15, textStyle: .subheadline)
                    .accessibilityHidden(true)
            }
            .foregroundStyle(.white)
            .frame(maxWidth: .infinity, minHeight: 48)
            .background(.white.opacity(0.05), in: .rect(cornerRadius: 12))
            .contentShape(.rect)
        }
        .buttonStyle(TileButton())
    }
}

/// "As himself": talk shows, award shows and documentaries, folded under
/// their own toggle and read when opened.
private struct SelfCreditsFold: View {
    let personID: Int
    let line: PersonPage.SelfLine
    let me: PersonMe?

    @Environment(AppModel.self) private var model
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var open = false
    @State private var answer: PersonSelfCredits?
    @State private var failed = false

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s12) {
            Button {
                withAnimation(reduceMotion ? nil : .snappy) { open.toggle() }
            } label: {
                HStack(spacing: Spacing.s12) {
                    VStack(alignment: .leading, spacing: 0) {
                        Text(verbatim: line.label)
                            .kitFont(.bodySm, weight: .medium)
                            .foregroundStyle(.white)
                        // The web's summary inherits the toggle's body-sm.
                        Text(verbatim: line.summary)
                            .kitFont(.bodySm)
                            .foregroundStyle(.white.opacity(0.6))
                            .lineLimit(1)
                    }
                    Spacer(minLength: 0)
                    GlyphIcon(glyph: .chevronDown15, size: 15, textStyle: .subheadline)
                        .foregroundStyle(.white.opacity(0.6))
                        .rotationEffect(.degrees(open ? 180 : 0))
                        .accessibilityHidden(true)
                }
                .padding(.horizontal, Spacing.s16)
                .padding(.vertical, Spacing.s8)
                .frame(maxWidth: .infinity, minHeight: 48, alignment: .leading)
                .background(.white.opacity(0.04), in: .rect(cornerRadius: 12))
                .contentShape(.rect)
            }
            .buttonStyle(TileButton())
            .accessibilityValue(Text(open ? .personExpanded : .personCollapsed))
            if open {
                content
                    .task { await load() }
            }
        }
    }

    @ViewBuilder private var content: some View {
        if let answer {
            PersonShowRows(rows: answer.rows, me: me, source: "person-self")
        } else if failed {
            RetryLine(message: .personSelfUnavailable, look: .row) {
                await load()
            }
        } else {
            VStack(alignment: .leading, spacing: Spacing.s12) {
                ForEach(0..<min(line.count, 4), id: \.self) { _ in
                    GhostLine(.bodySm, width: .fraction(0.7))
                }
            }
            .ghostPulse()
        }
    }

    private func load() async {
        failed = false
        failed = await model.loadPage(.personSelfCredits(personID), showing: answer) { answer = $0 } != nil
    }
}
