import Core
import SwiftUI

/// Presents series Remote, WatchHistorySheet, and Profile Social lists from any
/// Profile screen across all 3 Duo poses (`ClosedBottomCard`, `.sheet`,
/// `RemotePopoverOverlay`, and `WideModalOverlay`).
struct ProfileOverlayHost: ViewModifier {
    @Bindable var presentation: DuoPresentationCoordinator<ProfileOverlay>
    let session: ProfileSession
    let toast: ToastCenter
    let onOpenHistory: (SeriesPage, Series) -> Void

    @Environment(AppModel.self) private var model
    @Environment(\.pose) private var pose
    @Environment(\.kitWide) private var kitWide
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    func body(content: Content) -> some View {
        content
            .environment(\.toastCenter, toast)
            .sheet(item: $presentation.sheetTarget, onDismiss: {
                presentation.onSheetDismissed()
            }) { sheet in
                switch sheet {
                case let .remote(target):
                    RemoteSheet(
                        series: target.resolvedSeries,
                        page: target.page,
                        toast: toast,
                        onOpenHistory: {
                            onOpenHistory(target.page, target.resolvedSeries)
                        }
                    )
                case let .history(target):
                    WatchHistorySheet(
                        page: target.page,
                        series: target.resolvedSeries,
                        toast: toast,
                        asSheet: true
                    ) {
                        presentation.close()
                    }
                case let .social(kind):
                    ProfileSocialSheet(
                        session: session,
                        initialKind: kind,
                        toast: toast,
                        asSheet: true,
                        onClose: {
                            presentation.close()
                        }
                    )
                case let .calendarDay(target):
                    calendarDaySheet(target)
                case .libraryStatus:
                    libraryStatusSheetView(asSheet: true)
                case .historyCameFrom:
                    historyCameFromSheetView(asSheet: true)
                case .historyJump:
                    historyJumpSheetView(asSheet: true)
                case .statsYears:
                    statsYearsSheetView(asSheet: true)
                }
            }
            .overlay { if pose == .closed { closedRemoteOverlay } }
            .overlay { if pose == .wide { wideRemoteOverlay } }
            .overlay { if pose == .closed { closedHistoryOverlay } }
            .overlay { if pose == .closed { closedSocialOverlay } }
            .overlay { if pose == .closed { closedPickerOverlay } }
            .overlay { if pose == .wide { wideHistoryOverlay } }
            .overlay { if pose == .closed { closedCalendarDayOverlay } }
            .overlay { if pose == .wide { wideCalendarDayOverlay } }
            .overlay {
                let showsHistoryOverlay: Bool = if case .history = presentation.inPageTarget { true } else { false }
                if presentation.sheetTarget == nil && !showsHistoryOverlay {
                    ToastOverlay(center: toast)
                }
            }
            .onAppear { syncPresentationLayout() }
            .onChange(of: pose) { _, _ in syncPresentationLayout() }
            .onChange(of: kitWide) { _, _ in syncPresentationLayout() }
            .onDisappear { presentation.cancelTasks() }
    }

    private func syncPresentationLayout() {
        withAnimation(reduceMotion ? nil : .snappy(duration: 0.24)) {
            presentation.syncLayout(pose: pose, wide: kitWide)
        }
    }

    @ViewBuilder private var closedRemoteOverlay: some View {
        let target: ProfileRemoteTarget? = if case let .remote(item) = presentation.cardTarget { item } else { nil }
        ClosedRemoteCard(
            item: target,
            title: \.title,
            series: \.resolvedSeries,
            page: \.page,
            toast: toast,
            onOpenHistory: { target in
                onOpenHistory(target.page, target.resolvedSeries)
            },
            onClose: {
                withAnimation(reduceMotion ? .none : .snappy(duration: 0.24)) {
                    presentation.close()
                }
            }
        )
    }

    @ViewBuilder private var wideRemoteOverlay: some View {
        let target: ProfileRemoteTarget? = if case let .remote(item) = presentation.panelTarget { item } else { nil }
        RemotePopoverOverlay(
            item: target,
            series: \.resolvedSeries,
            page: \.page,
            toast: toast,
            anchorFrame: \.anchorFrame,
            onOpenHistory: { item in
                onOpenHistory(item.page, item.resolvedSeries)
            },
            onClose: {
                withAnimation(reduceMotion ? .none : .spring(response: 0.25, dampingFraction: 0.88)) {
                    presentation.close()
                }
            }
        )
    }

    @ViewBuilder private var closedHistoryOverlay: some View {
        let target: ProfileHistoryTarget? = if case let .history(item) = presentation.cardTarget { item } else { nil }
        ClosedBottomCard(
            item: target,
            sizing: { _ in .expandable },
            overlayGrabber: { _ in true },
            onClose: {
                withAnimation(reduceMotion ? .none : .snappy(duration: 0.25)) {
                    presentation.close()
                }
            }
        ) { _ in
            EmptyView()
        } content: { target, _ in
            WatchHistorySheet(
                page: target.page,
                series: target.resolvedSeries,
                toast: toast,
                asSheet: false,
                onClose: {
                    withAnimation(reduceMotion ? .none : .snappy(duration: 0.25)) {
                        presentation.close()
                    }
                }
            )
        } background: { target, expanded in
            ZStack {
                CardLiquidGlassFill()
                Color(ink: target.resolvedSeries.art.backdropColor)
                    .mix(with: .white, by: 0.03, in: .device)
                    .opacity(expanded ? 1 : 0)
            }
            .animation(reduceMotion ? nil : .snappy(duration: 0.28), value: expanded)
        }
    }

    @ViewBuilder private var closedSocialOverlay: some View {
        let target: ProfileSocialKind? = if case let .social(kind) = presentation.cardTarget { kind } else { nil }
        ClosedBottomCard(
            item: target,
            sizing: { _ in .expandable },
            overlayGrabber: { _ in false },
            onClose: {
                withAnimation(reduceMotion ? .none : .snappy(duration: 0.25)) {
                    presentation.close()
                }
            }
        ) { kind in
            VStack(spacing: 0) {
                ZStack {
                    Text(kind.label)
                        .kitFont(.body, weight: .semibold)
                        .foregroundStyle(.white)
                    HStack {
                        CloseCircleButton {
                            withAnimation(reduceMotion ? .none : .snappy(duration: 0.25)) {
                                presentation.close()
                            }
                        }
                        Spacer(minLength: 0)
                    }
                    .padding(.leading, Spacing.s16)
                }
                .frame(height: 60)
                Rectangle()
                    .fill(.white.opacity(0.08))
                    .frame(height: 0.5)
            }
        } content: { kind, _ in
            ProfileSocialSheet(
                session: session,
                initialKind: kind,
                toast: toast,
                asSheet: false,
                onClose: {
                    withAnimation(reduceMotion ? .none : .snappy(duration: 0.25)) {
                        presentation.close()
                    }
                }
            )
        } background: { _, expanded in
            ZStack {
                CardLiquidGlassFill()
                Color(.ground).opacity(expanded ? 1 : 0)
            }
            .animation(reduceMotion ? nil : .snappy(duration: 0.28), value: expanded)
        }
    }

    @ViewBuilder private var closedPickerOverlay: some View {
        let target: ProfilePickerOverlayTarget? = switch presentation.cardTarget {
        case .libraryStatus: .libraryStatus
        case .historyCameFrom: .historyCameFrom
        case .historyJump: .historyJump
        case .statsYears: .statsYears
        case .remote, .history, .social, .calendarDay, nil: nil
        }

        ClosedBottomCard(
            item: target,
            sizing: { item in
                item == .libraryStatus ? .fit : .expandable
            },
            overlayGrabber: { _ in false },
            onClose: { closeAnimated() }
        ) { item in
            VStack(spacing: 0) {
                ZStack {
                    Text(item.title)
                        .kitFont(.body, weight: .semibold)
                        .foregroundStyle(.white)
                    HStack {
                        CloseCircleButton {
                            closeAnimated()
                        }
                        Spacer(minLength: 0)
                    }
                    .padding(.leading, Spacing.s16)
                }
                .frame(height: 60)
                Rectangle()
                    .fill(.white.opacity(0.08))
                    .frame(height: 0.5)
            }
        } content: { item, _ in
            switch item {
            case .libraryStatus:
                libraryStatusSheetView(asSheet: false)
            case .historyCameFrom:
                historyCameFromSheetView(asSheet: false)
            case .historyJump:
                historyJumpSheetView(asSheet: false)
            case .statsYears:
                statsYearsSheetView(asSheet: false)
            }
        } background: { _, expanded in
            ZStack {
                CardLiquidGlassFill()
                Color(.ground).opacity(expanded ? 1 : 0)
            }
            .animation(reduceMotion ? nil : .snappy(duration: 0.28), value: expanded)
        }
    }

    @ViewBuilder
    private func libraryStatusSheetView(asSheet: Bool) -> some View {
        if let filters = session.library?.watchingFilters {
            ProfileLibraryStatusSheet(
                filters: filters,
                active: session.libraryFilter ?? session.library?.filter,
                asSheet: asSheet,
                onPick: { nextFilter in
                    closeAnimated()
                    session.libraryFilter = nextFilter
                    Task {
                        await session.loadLibrary(
                            model: model,
                            filter: nextFilter,
                            clearFilter: nextFilter == nil
                        )
                    }
                },
                onClose: { closeAnimated() }
            )
        }
    }

    @ViewBuilder
    private func historyCameFromSheetView(asSheet: Bool) -> some View {
        if let cameFrom = session.history?.cameFrom {
            ProfileHistoryCameFromSheet(
                cameFrom: cameFrom,
                asSheet: asSheet,
                onPick: { picked in
                    closeAnimated()
                    Task {
                        if let picked {
                            await session.loadHistory(model: model, from: picked)
                        } else {
                            await session.loadHistory(model: model, clearSource: true)
                        }
                    }
                },
                onClose: { closeAnimated() }
            )
        }
    }

    @ViewBuilder
    private func historyJumpSheetView(asSheet: Bool) -> some View {
        if let history = session.history {
            ProfileHistoryJumpSheet(
                jump: history.jump,
                activeMonth: session.historyMonth ?? history.months.first?.key,
                isOwner: history.isOwner,
                asSheet: asSheet,
                onJumpLatest: {
                    closeAnimated()
                    Task { await session.loadHistory(model: model, clearMonth: true) }
                },
                onSelectMonth: { monthKey in
                    closeAnimated()
                    Task { await session.loadHistory(model: model, month: monthKey) }
                },
                onClose: { closeAnimated() }
            )
        }
    }

    @ViewBuilder
    private func statsYearsSheetView(asSheet: Bool) -> some View {
        if let stats = session.anyStats {
            ProfileStatsYearsSheet(
                years: stats.years,
                selectedYear: session.selectedStatsYear,
                asSheet: asSheet,
                onPickYear: { year in
                    closeAnimated()
                    session.selectedStatsYear = year
                    Task { await session.loadStats(year: year, model: model) }
                },
                onClose: { closeAnimated() }
            )
        }
    }

    private func closeAnimated() {
        withAnimation(reduceMotion ? .none : .snappy(duration: 0.25)) {
            presentation.close()
        }
    }

    @ViewBuilder private var wideHistoryOverlay: some View {
        let target: ProfileHistoryTarget? = if case let .history(item) = presentation.panelTarget { item } else { nil }
        WideModalOverlay(
            item: target,
            onClose: {
                withAnimation(reduceMotion ? .none : .snappy(duration: 0.25)) {
                    presentation.close()
                }
            }
        ) { target in
            WatchHistorySheet(
                page: target.page,
                series: target.resolvedSeries,
                toast: toast,
                asSheet: false,
                onClose: {
                    withAnimation(reduceMotion ? .none : .snappy(duration: 0.25)) {
                        presentation.close()
                    }
                }
            )
        } background: { target in
            Color(ink: target.resolvedSeries.art.backdropColor).mix(with: .white, by: 0.03, in: .device)
        }
    }

    @ViewBuilder
    private func calendarDaySheet(_ target: ProfileCalendarDayTarget) -> some View {
        let activeDate = Binding(
            get: { session.selectedCalendarDay ?? target.date },
            set: { session.selectedCalendarDay = $0 }
        )

        ProfileCalendarDaySheetView(
            session: session,
            target: target,
            activeDate: activeDate,
            onClose: {
                presentation.close()
                session.selectedCalendarDay = nil
            }
        )
        .onDisappear {
            if presentation.sheetTarget == nil && presentation.inPageTarget == nil {
                session.selectedCalendarDay = nil
            }
        }
    }

    @ViewBuilder private var closedCalendarDayOverlay: some View {
        let target: ProfileCalendarDayTarget? = if case let .calendarDay(item) = presentation.cardTarget { item } else { nil }
        let activeDate = Binding(
            get: { session.selectedCalendarDay ?? target?.date ?? "" },
            set: { session.selectedCalendarDay = $0 }
        )

        ClosedBottomCard(
            item: target,
            sizing: { _ in .fit },
            overlayGrabber: { _ in false },
            onClose: {
                session.selectedCalendarDay = nil
                withAnimation(reduceMotion ? .none : .snappy(duration: 0.25)) {
                    presentation.close()
                }
            }
        ) { item in
            let day = session.calendar?.days.first { $0.date == (session.selectedCalendarDay ?? item.date) }
            VStack(spacing: 0) {
                HStack(alignment: .center, spacing: Spacing.s12) {
                    CloseCircleButton {
                        session.selectedCalendarDay = nil
                        withAnimation(reduceMotion ? .none : .snappy(duration: 0.25)) {
                            presentation.close()
                        }
                    }

                    VStack(alignment: .leading, spacing: 2) {
                        Text(ProfileCalendarDayContent.longHeading(session.selectedCalendarDay ?? item.date))
                            .kitFont(.body, weight: .semibold)
                            .foregroundStyle(.white)
                            .lineLimit(1)
                        if let summary = day?.summary, !summary.isEmpty {
                            Text(summary)
                                .kitFont(.caption)
                                .foregroundStyle(.white.opacity(0.6))
                                .lineLimit(1)
                        }
                    }
                    Spacer(minLength: 0)
                }
                .padding(.horizontal, Spacing.s16)
                .padding(.vertical, Spacing.s12)
                Rectangle()
                    .fill(.white.opacity(0.08))
                    .frame(height: 0.5)
            }
        } content: { _, maxContentHeight in
            if let calendar = session.calendar {
                ProfileCalendarDayContent(
                    calendar: calendar,
                    selectedDate: activeDate,
                    showHeader: false,
                    asSheet: false,
                    maxScrollHeight: max(180, maxContentHeight - Spacing.s16),
                    onNavigate: {
                        session.selectedCalendarDay = nil
                        presentation.close()
                    },
                    onDismiss: {
                        session.selectedCalendarDay = nil
                        presentation.close()
                    }
                )
                .padding(.top, Spacing.s12)
                .padding(.horizontal, Spacing.s16)
                .padding(.bottom, Spacing.s16)
            }
        } background: { _, _ in
            CardLiquidGlassFill()
        }
    }

    @ViewBuilder private var wideCalendarDayOverlay: some View {
        let target: ProfileCalendarDayTarget? = if case let .calendarDay(item) = presentation.panelTarget { item } else { nil }
        let activeDate = Binding(
            get: { session.selectedCalendarDay ?? target?.date ?? "" },
            set: { session.selectedCalendarDay = $0 }
        )

        ProfileCalendarDayPopoverOverlay(
            target: target,
            calendar: session.calendar,
            selectedDate: activeDate,
            onNavigate: {
                session.selectedCalendarDay = nil
                withAnimation(reduceMotion ? .none : .spring(response: 0.25, dampingFraction: 0.88)) {
                    presentation.close()
                }
            },
            onClose: {
                session.selectedCalendarDay = nil
                withAnimation(reduceMotion ? .none : .spring(response: 0.25, dampingFraction: 0.88)) {
                    presentation.close()
                }
            }
        )
    }
}

private struct ProfileCalendarDaySheetView: View {
    let session: ProfileSession
    let target: ProfileCalendarDayTarget
    @Binding var activeDate: String
    let onClose: () -> Void

    @State private var detent: PresentationDetent = .height(410)

    var body: some View {
        let activeDay = session.calendar?.days.first { $0.date == activeDate }

        NavigationStack {
            Group {
                if let calendar = session.calendar {
                    ProfileCalendarDayContent(
                        calendar: calendar,
                        selectedDate: $activeDate,
                        showHeader: false,
                        asSheet: true,
                        onNavigate: onClose,
                        onDismiss: onClose
                    )
                    .padding(.horizontal, Spacing.s20)
                    .padding(.top, Spacing.s4)
                    .padding(.bottom, Spacing.s20)
                }
            }
            .background {
                Color(.ground)
                    .opacity(detent == .large ? 1 : 0)
                    .ignoresSafeArea()
                    .animation(.easeInOut(duration: 0.24), value: detent == .large)
            }
            .containerBackground(.clear, for: .navigation)
            .navigationBarTitleDisplayMode(.inline)
            .sheetChrome()
            .toolbar {
                ToolbarItem(placement: .principal) {
                    VStack(spacing: 1) {
                        Text(ProfileCalendarDayContent.longHeading(activeDate))
                            .kitFont(.body, weight: .semibold)
                            .foregroundStyle(.white)
                            .lineLimit(1)
                        if let summary = activeDay?.summary, !summary.isEmpty {
                            Text(summary)
                                .kitFont(.caption)
                                .foregroundStyle(.white.opacity(0.6))
                                .lineLimit(1)
                        }
                    }
                }
                SheetClose(action: onClose)
            }
        }
        .presentationDetents([.height(410), .medium, .large], selection: $detent)
        .presentationDragIndicator(.visible)
        .duoSheetPlacement()
    }
}

private enum ProfilePickerOverlayTarget: Equatable {
    case libraryStatus
    case historyCameFrom
    case historyJump
    case statsYears

    var title: String {
        switch self {
        case .libraryStatus: "Status"
        case .historyCameFrom: "Came from"
        case .historyJump: "Jump to"
        case .statsYears: "Years"
        }
    }
}
