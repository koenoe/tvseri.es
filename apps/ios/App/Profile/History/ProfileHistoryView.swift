import Artwork
import AuthenticationServices
import Core
import SwiftUI

/// The diary (`HistoryPage` + `Diary`): month headers, the `44/72 pt` day
/// rail, backdrop-tinted cards with always-open runs, pagination, and zero
/// CSV/import copy. Came from and Jump to are the Library's Filter sheet,
/// and the page title carries the count and the active filter (owner,
/// 10 Dec: no doubled sort or filter controls).
struct ProfileHistoryView: View {
    @Bindable var session: ProfileSession
    let toast: ToastCenter
    var onOpenRemote: (ProfileHistory.Row, CGRect) -> Void = { _, _ in }
    var onOpenHistory: (ProfileHistory.Row) -> Void = { _ in }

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
        // Nothing to show, or a pick whose read failed (the diary shown is
        // another pick's): the web's error boundary in the diary's place.
        if session.historyError != nil {
            RetryLine(message: "History didn’t load.") {
                await session.retry(.history, model: model)
            }
            .recordsSnapshotFrame("history-failed")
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

        VStack(alignment: .leading, spacing: Spacing.s20) {
            if let newer = history.newerMonth {
                DashedFoldPill(title: "Back to \(newer.title)", compact: true) {
                    Task { await session.loadHistory(model: model, month: newer.key) }
                }
            }

            if isEmpty {
                dayZeroView(isOwner: history.isOwner, username: history.username)
            } else {
                // Nothing from the source in the month jumped to, then the
                // older months it has (the web's `Diary`).
                if let filterZero = history.filterZero {
                    filterZeroCard(filterZero)
                        .recordsSnapshotFrame("history-filter-zero")
                }
                // The card alone keeps its page as it was.
                if history.filterZero == nil || !history.months.isEmpty {
                    LazyVStack(alignment: .leading, spacing: Spacing.s20) {
                        ForEach(Array(history.months.enumerated()), id: \.element.id) { index, month in
                            monthSection(month, isOwner: history.isOwner)
                                .ghostPulse(loading)
                                .recordsSnapshotFrame("history-month-\(index)")
                        }
                    }
                }
            }

            if history.nextCursor != nil {
                if session.historyMoreFailed {
                    PageFailedNotice { await session.loadMoreHistory(model: model) }
                } else {
                    DashedFoldPill(
                        title: "Load older history",
                        isLoading: session.loadingMoreHistory
                    ) {
                        Task { await session.loadMoreHistory(model: model) }
                    }
                }
            }

            if let undatedLine = history.undatedLine, !undatedLine.isEmpty {
                Text(undatedLine)
                    .kitFont(.meta)
                    .foregroundStyle(.white.opacity(0.6))
            }
        }
        .padding(.horizontal, Spacing.page)
        // A pick reading: the diary shown fades until the new one lands
        // (the web's `useDiaryJump`, 120 ms).
        .animation(.easeOut(duration: 0.12)) { $0.opacity(session.historyPickPending ? 0 : 1) }
        // Only its 768 step is read: one body per flip, not per point.
        .onGeometryChange(for: CGFloat.self) { $0.size.width >= 768 ? 768 : 0 } action: { width = $0 }
    }

    private func monthSection(_ month: ProfileHistory.Month, isOwner: Bool) -> some View {
        LazyVStack(alignment: .leading, spacing: 0) {
            ProfileHistoryMonthHeader(title: month.title, summary: month.summary)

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
