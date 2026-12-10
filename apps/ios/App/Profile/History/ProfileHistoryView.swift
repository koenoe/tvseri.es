import Artwork
import AuthenticationServices
import Core
import SwiftUI

/// Profile Watch History screen (`HistoryPage` + `Diary`): `kitWide` section
/// header, active `FilterStatus` banner, `ProfileHistoryMonthHeader` (`Came from`
/// & `Jump` modal sheets), `44/72 pt` day left rail, backdrop-tinted cards with
/// always-open runs, pagination, and zero CSV/import copy.
struct ProfileHistoryView: View {
    @Bindable var session: ProfileSession
    let toast: ToastCenter
    var onOpenCameFrom: () -> Void = {}
    var onOpenJump: () -> Void = {}
    var onOpenRemote: (ProfileHistory.Row, CGRect) -> Void = { _, _ in }
    var onOpenHistory: (ProfileHistory.Row) -> Void = { _ in }
    /// The Library's History: Came from and Jump sit in the system toolbar
    /// and the page title carries the count and the active filter.
    var controlsInToolbar = false

    @Environment(AppModel.self) private var model
    @Environment(\.kitWide) private var kitWide
    @Environment(\.webAuthenticationSession) private var webAuthenticationSession
    /// The diary's own width, measured: the web's row and day rail switch
    /// at a 768 viewport, and the page here is its viewport. Open wide
    /// beside the Library's panel it's ~520 pt (the phone's rows), without
    /// it the window's (the desktop rows).
    @State private var width: CGFloat?

    /// The web's md diary (`max-md:` off): the 72 pt day rail and the
    /// desktop row. Before the first measure, the window's step.
    private var desktopRows: Bool { (width ?? (kitWide ? 768 : 0)) >= 768 }

    var body: some View {
        if session.history == nil, session.historyError != nil, !session.loadingHistory {
            RetryLine(message: "History didn’t load.") {
                Task { await session.loadHistory(model: model) }
            }
            .padding(.horizontal, Spacing.page)
        } else {
            // One tree: the real months and rows on a placeholder answer
            // until the history lands. Each block pulses itself.
            let loading = session.history == nil
            content(session.history ?? .placeholder, loading: loading)
                .placeholderPage(loading)
                .snapshotFramePrefix(loading ? "placeholder-" : "")
        }
    }

    @ViewBuilder
    private func content(_ history: ProfileHistory, loading: Bool) -> some View {
        let isEmpty = history.months.isEmpty && history.cameFrom?.active == nil && session.historyMonth == nil
        let hasSources = !(history.cameFrom?.sources.isEmpty ?? true)
        let hasJump = !controlsInToolbar && (!history.jump.years.isEmpty || (history.jump.thisWeek?.count ?? 0) > 0)

        VStack(alignment: .leading, spacing: Spacing.s20) {
            if kitWide && !controlsInToolbar {
                VStack(alignment: .leading, spacing: Spacing.s8) {
                    ProfileSectionHead(
                        title: "History",
                        trailing: {
                            if history.episodesCount > 0 {
                                Text("\(history.episodesCount.formatted()) episodes")
                                    .kitFont(.meta)
                                    .monospacedDigit()
                                    .foregroundStyle(.white.opacity(0.6))
                            }
                        }
                    )

                    Text(
                        history.isOwner
                            ? "Everything you watched, by day, newest first. One row is one series on one day."
                            : "What @\(history.username) watched, by day, newest first."
                    )
                    .kitFont(.meta)
                    .foregroundStyle(.white.opacity(0.6))
                }
                .ghostPulse(loading)
            }

            if !controlsInToolbar,
               let cameFrom = history.cameFrom,
               let activeSource = cameFrom.active {
                filterStatusBanner(cameFrom: cameFrom, activeSource: activeSource)
            }

            if let newer = history.newerMonth {
                DashedFoldPill(title: "Back to \(newer.title)", compact: true) {
                    Task { await session.loadHistory(model: model, month: newer.key) }
                }
            }

            if isEmpty {
                dayZeroView(isOwner: history.isOwner, username: history.username)
            } else if let filterZero = history.filterZero {
                filterZeroCard(filterZero)
            } else {
                LazyVStack(alignment: .leading, spacing: Spacing.s20) {
                    ForEach(Array(history.months.enumerated()), id: \.element.id) { index, month in
                        monthSection(
                            month,
                            isOwner: history.isOwner,
                            hasActiveSource: history.cameFrom?.active != nil,
                            hasSources: !controlsInToolbar && hasSources,
                            hasJump: hasJump
                        )
                        .ghostPulse(loading)
                        .recordsSnapshotFrame("history-month-\(index)")
                    }
                }
            }

            if history.nextCursor != nil {
                DashedFoldPill(
                    title: "Load older history",
                    isLoading: session.loadingMoreHistory
                ) {
                    Task { await session.loadMoreHistory(model: model) }
                }
            }

            if let undatedLine = history.undatedLine, !undatedLine.isEmpty {
                Text(undatedLine)
                    .kitFont(.meta)
                    .foregroundStyle(.white.opacity(0.6))
            }
        }
        .padding(.horizontal, Spacing.page)
        .onGeometryChange(for: CGFloat.self) { $0.size.width } action: { width = $0 }
    }

    private func filterStatusBanner(
        cameFrom: ProfileHistory.CameFrom,
        activeSource: ProfileWatchSource
    ) -> some View {
        let match = cameFrom.sources.first { $0.id == activeSource }
        let label = cameFrom.activeLabel ?? match?.label ?? activeSource.rawValue
        let count = cameFrom.activeCount ?? match?.count
        let shape = RoundedRectangle(cornerRadius: 12)

        return HStack(spacing: 10) {
            if let logo = match?.logo, !logo.isEmpty {
                LogoMark(url: logo, slot: .icon) {
                    Color.white.opacity(0.1)
                }
                .frame(width: 16, height: 16)
                .clipShape(.rect(cornerRadius: 4))
            } else {
                GlyphIcon(glyph: .eye16, size: 16)
                    .foregroundStyle(.white.opacity(0.7))
            }

            HStack(spacing: Spacing.s4) {
                if kitWide {
                    Text("Showing")
                }
                Text(label)
                    .fontWeight(.semibold)
                    .foregroundStyle(.white)
                if let count {
                    Text("· \(count.formatted())")
                        .monospacedDigit()
                    if kitWide {
                        Text(count == 1 ? "episode" : "episodes")
                    }
                }
            }
            .kitFont(.bodySm)
            .foregroundStyle(.white.opacity(0.8))
            .lineLimit(1)

            Spacer(minLength: 0)

            Button {
                Task { await session.loadHistory(model: model, clearSource: true) }
            } label: {
                HStack(spacing: Spacing.s6) {
                    GlyphIcon(glyph: .close16, size: 14)
                        .accessibilityHidden(true)
                    Text("Show everything")
                        .lineLimit(1)
                        .fixedSize(horizontal: true, vertical: false)
                }
            }
            .buttonStyle(.borderedCapsule(.xs, leadingIcon: true))
        }
        .padding(.leading, 14)
        .padding(.trailing, Spacing.s6)
        .padding(.vertical, Spacing.s6)
        .frame(minHeight: 44)
        .background(.white.opacity(0.05), in: shape)
    }

    private func monthSection(
        _ month: ProfileHistory.Month,
        isOwner: Bool,
        hasActiveSource: Bool,
        hasSources: Bool,
        hasJump: Bool
    ) -> some View {
        LazyVStack(alignment: .leading, spacing: 0) {
            ProfileHistoryMonthHeader(
                title: month.title,
                summary: month.summary,
                hasActiveSource: hasActiveSource,
                hasSources: hasSources,
                hasJump: hasJump,
                onOpenCameFrom: onOpenCameFrom,
                onOpenJump: onOpenJump
            )

            ForEach(month.days) { day in
                dayBlock(day, isOwner: isOwner)
            }
        }
    }

    private func dayBlock(_ day: ProfileHistory.Day, isOwner: Bool) -> some View {
        let desktop = desktopRows
        let railWidth: CGFloat = desktop ? 72 : 44
        let gap: CGFloat = desktop ? Spacing.s16 : 10

        return HStack(alignment: .top, spacing: gap) {
            VStack(alignment: .leading, spacing: 0) {
                Text(day.weekday.uppercased())
                    .kitFont(.overline)
                    .foregroundStyle(.white.opacity(0.6))

                // `text-[28px] leading-8`, `text-[22px] leading-[26px]` on a phone.
                Text("\(day.day)")
                    .kitFont(.numeral, size: desktop ? 28 : 22, lineHeight: desktop ? 32 : 26)
                    .monospacedDigit()
                    .foregroundStyle(.white)
            }
            .frame(width: railWidth, alignment: .leading)
            .padding(.top, 2)

            VStack(spacing: 10) {
                ForEach(day.rows) { row in
                    let watchlist = model.listState(.watchlist, seriesID: row.seriesId, fallback: row.onWatchlist)
                    ProfileHistoryRowCard(
                        row: row,
                        isOwner: isOwner,
                        onWatchlist: watchlist.isOn ?? row.onWatchlist,
                        isWatchlistBusy: watchlist.isBusy,
                        desktop: desktop,
                        onToggleWatchlist: {
                            model.press(
                                .watchlist,
                                seriesID: row.seriesId,
                                fallback: row.onWatchlist,
                                toast: toast,
                                signIn: webAuthenticationSession
                            )
                        },
                        onOpenRemote: { frame in
                            onOpenRemote(row, frame)
                        }
                    )
                    .modifier(
                        ProfileHistoryRowMenu(
                            row: row,
                            isOwner: isOwner,
                            onOpenRemote: { onOpenRemote(row, .zero) },
                            onOpenHistory: { onOpenHistory(row) }
                        )
                    )
                    .recordsSnapshotFrame("history-row-\(row.id)")
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
        }
        .padding(.vertical, desktop ? 14 : Spacing.s12)
        .overlay(alignment: .top) {
            Rectangle()
                .fill(.white.opacity(0.06))
                .frame(height: 1)
        }
    }

    private func dayZeroView(isOwner: Bool, username: String) -> some View {
        ProfileEmptyState(
            glyph: .history18,
            title: "Nothing watched yet",
            subtitle: isOwner
                ? "Every episode you mark lands here by day, newest first. Open any series and tap the eye on an episode."
                : "Episodes @\(username) marks land here by day."
        )
    }

    private func filterZeroCard(_ zero: ProfileHistory.FilterZero) -> some View {
        let shape = RoundedRectangle(cornerRadius: 12)
        return VStack(alignment: .leading, spacing: Spacing.s12) {
            Text(zero.title)
                .kitFont(.title3)
                .foregroundStyle(.white)
            Text(zero.body)
                .kitFont(.bodySm)
                .foregroundStyle(.white.opacity(0.72))
            HStack(spacing: Spacing.s8) {
                Button("Show everything") {
                    Task { await session.loadHistory(model: model, clearSource: true, clearMonth: true) }
                }
                .buttonStyle(.borderedCapsule(.sm, leadingIcon: false))

                if let nextKey = zero.nextMonthKey, let nextTitle = zero.nextMonthTitle {
                    Button(nextTitle) {
                        Task { await session.loadHistory(model: model, month: nextKey) }
                    }
                    .buttonStyle(.borderedCapsule(.sm, leadingIcon: false))
                }
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(Spacing.s16)
        .background(.white.opacity(0.05), in: shape)
    }
}
