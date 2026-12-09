import Artwork
import Core
import SwiftUI

/// Profile Watch History screen (`HistoryPage` + `Diary`): `kitWide` section
/// header, active `FilterStatus` banner, `ProfileHistoryMonthHeader` (`Came from`
/// & `Jump` modal sheets), `44/72 pt` day left rail, backdrop-tinted cards with
/// always-open runs, pagination, and zero CSV/import copy.
struct ProfileHistoryView: View {
    @Bindable var session: ProfileSession
    let toast: ToastCenter
    var onOpenRemote: (ProfileHistory.Row, CGRect) -> Void = { _, _ in }

    @Environment(AppModel.self) private var model
    @Environment(\.kitWide) private var kitWide

    @State private var cameFromPresented = false
    @State private var jumpPresented = false
    @State private var watchlistOverrides: [Int: Bool] = [:]
    @State private var busyWatchlistIDs: Set<Int> = []

    var body: some View {
        if let history = session.history {
            let isEmpty = history.months.isEmpty && history.cameFrom?.active == nil && session.historyMonth == nil
            let safeCameFromSources = history.cameFrom?.sources.filter { $0.id != .csv } ?? []
            let hasJump = !history.jump.years.isEmpty || (history.jump.thisWeek?.count ?? 0) > 0

            VStack(alignment: .leading, spacing: Spacing.s20) {
                if kitWide {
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
                }

                if let cameFrom = history.cameFrom,
                   let activeSource = cameFrom.active,
                   activeSource != .csv {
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
                        ForEach(history.months) { month in
                            monthSection(
                                month,
                                isOwner: history.isOwner,
                                hasActiveSource: history.cameFrom?.active != nil && history.cameFrom?.active != .csv,
                                hasSources: !safeCameFromSources.isEmpty,
                                hasJump: hasJump
                            )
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
            .sheet(isPresented: $cameFromPresented) {
                if let cameFrom = session.history?.cameFrom {
                    ProfileHistoryCameFromSheet(
                        cameFrom: cameFrom,
                        onPick: { picked in
                            cameFromPresented = false
                            Task {
                                if let picked {
                                    await session.loadHistory(model: model, from: picked)
                                } else {
                                    await session.loadHistory(model: model, clearSource: true)
                                }
                            }
                        },
                        onClose: { cameFromPresented = false }
                    )
                }
            }
            .sheet(isPresented: $jumpPresented) {
                if let jump = session.history?.jump {
                    ProfileHistoryJumpSheet(
                        jump: jump,
                        activeMonth: session.historyMonth ?? session.history?.months.first?.key,
                        isOwner: history.isOwner,
                        onJumpLatest: {
                            jumpPresented = false
                            Task { await session.loadHistory(model: model, clearMonth: true) }
                        },
                        onSelectMonth: { monthKey in
                            jumpPresented = false
                            Task { await session.loadHistory(model: model, month: monthKey) }
                        },
                        onClose: { jumpPresented = false }
                    )
                }
            }
        } else if session.historyError != nil {
            RetryLine(message: "History didn’t load.") {
                Task { await session.loadHistory(model: model) }
            }
            .padding(.horizontal, Spacing.page)
        } else {
            historySkeleton
                .padding(.horizontal, Spacing.page)
        }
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
                    GlyphIcon(glyph: .close16, size: 13)
                        .accessibilityHidden(true)
                    Text("Show everything")
                        .kitFont(.meta, weight: .medium)
                        .lineLimit(1)
                        .fixedSize(horizontal: true, vertical: false)
                }
                .foregroundStyle(.white)
                .padding(.horizontal, Spacing.s12)
                .frame(height: 32)
                .background(.white.opacity(0.08), in: .capsule)
                .frame(minHeight: 44)
                .contentShape(.capsule)
                .padding(.vertical, -Spacing.s6)
            }
            .buttonStyle(.plain)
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
        VStack(alignment: .leading, spacing: 0) {
            ProfileHistoryMonthHeader(
                title: month.title,
                summary: month.summary,
                hasActiveSource: hasActiveSource,
                hasSources: hasSources,
                hasJump: hasJump,
                onOpenCameFrom: { cameFromPresented = true },
                onOpenJump: { jumpPresented = true }
            )

            ForEach(month.days) { day in
                dayBlock(day, isOwner: isOwner)
            }
        }
    }

    private func dayBlock(_ day: ProfileHistory.Day, isOwner: Bool) -> some View {
        let railWidth: CGFloat = kitWide ? 72 : 44
        let gap: CGFloat = kitWide ? Spacing.s16 : 10

        return HStack(alignment: .top, spacing: gap) {
            VStack(alignment: .leading, spacing: 2) {
                Text(day.weekday.uppercased())
                    .kitFont(.overline)
                    .foregroundStyle(.white.opacity(0.6))

                Text("\(day.day)")
                    .font(
                        Font.custom(KitFont.Face.inter.name, size: kitWide ? 28 : 22, relativeTo: .title2)
                            .weight(.bold)
                    )
                    .monospacedDigit()
                    .foregroundStyle(.white)
            }
            .frame(width: railWidth, alignment: .leading)
            .padding(.top, 2)

            VStack(spacing: 10) {
                ForEach(day.rows) { row in
                    let onWatchlist = watchlistOverrides[row.seriesId] ?? row.onWatchlist
                    ProfileHistoryRowCard(
                        row: row,
                        isOwner: isOwner,
                        onWatchlist: onWatchlist,
                        isWatchlistBusy: busyWatchlistIDs.contains(row.seriesId),
                        onToggleWatchlist: {
                            toggleWatchlist(row, currentlyOn: onWatchlist)
                        },
                        onOpenRemote: { frame in
                            onOpenRemote(row, frame)
                        }
                    )
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
        }
        .padding(.vertical, kitWide ? 14 : Spacing.s12)
        .overlay(alignment: .top) {
            Rectangle()
                .fill(.white.opacity(0.06))
                .frame(height: 1)
        }
    }

    private func toggleWatchlist(_ row: ProfileHistory.Row, currentlyOn: Bool) {
        guard !busyWatchlistIDs.contains(row.seriesId) else { return }
        busyWatchlistIDs.insert(row.seriesId)
        watchlistOverrides[row.seriesId] = !currentlyOn
        Task {
            defer { busyWatchlistIDs.remove(row.seriesId) }
            do {
                _ = try await model.applyMutation(
                    row.seriesId,
                    region: session.region,
                    command: .setInList(list: .watchlist, value: !currentlyOn)
                )
            } catch {
                watchlistOverrides[row.seriesId] = currentlyOn
                toast.show("Couldn’t update watchlist.", isError: true)
            }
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

    private var historySkeleton: some View {
        VStack(alignment: .leading, spacing: Spacing.s16) {
            Ghost(shape: .rect(cornerRadius: 12)).frame(height: 88)
            Ghost(shape: .rect(cornerRadius: 12)).frame(height: 180)
            Ghost(shape: .rect(cornerRadius: 12)).frame(height: 88)
        }
        .placeholderState()
    }
}
