import Core
import SwiftUI

/// A profile screen's overlays (a series' Remote and watch history, a
/// calendar day, the pickers) through the shared `DuoOverlayHost`.
struct ProfileOverlayHost: ViewModifier {
    let presentation: OverlayPresenter<ProfileOverlay>
    let session: ProfileSession
    let toast: ToastCenter
    let onOpenHistory: (SeriesPage, Series) -> Void

    @Environment(AppModel.self) private var model

    func body(content: Content) -> some View {
        let forms = seriesForms
        content
            .environment(\.toastCenter, toast)
            .duoOverlays(presentation, toast: toast) { overlay in
                switch overlay {
                case let .series(series): forms.sheet(series)
                case let .calendarDay(target): calendarDaySheet(target)
                case .libraryStatus: libraryStatusSheetView(asSheet: true)
                case .libraryFilter: LibraryListFilterSheet(session: session, asSheet: true) { presentation.close() }
                case .historyFilter: LibraryHistoryFilterSheet(session: session, asSheet: true) { presentation.close() }
                case .historyCameFrom: historyCameFromSheetView(asSheet: true)
                case .historyJump: historyJumpSheetView(asSheet: true)
                case .statsYears: statsYearsSheetView(asSheet: true)
                }
            } cardHeader: { overlay in
                switch overlay {
                case let .series(series): forms.cardHeader(series)
                case let .calendarDay(target): calendarDayCardHeader(target)
                case .libraryStatus, .libraryFilter, .historyFilter, .historyCameFrom, .historyJump, .statsYears:
                    OverlayHeader(title: overlay.pickerTitle, onClose: { presentation.close() })
                }
            } cardBody: { overlay, maxContentHeight in
                switch overlay {
                case let .series(series): forms.cardBody(series, maxContentHeight: maxContentHeight)
                case let .calendarDay(target): calendarDayCardBody(target, maxContentHeight: maxContentHeight)
                case .libraryStatus: libraryStatusSheetView(asSheet: false)
                case .libraryFilter: LibraryListFilterSheet(session: session, asSheet: false) { presentation.close() }
                case .historyFilter: LibraryHistoryFilterSheet(session: session, asSheet: false) { presentation.close() }
                case .historyCameFrom: historyCameFromSheetView(asSheet: false)
                case .historyJump: historyJumpSheetView(asSheet: false)
                case .statsYears: statsYearsSheetView(asSheet: false)
                }
            } cardFill: { overlay, expanded in
                switch overlay {
                case let .series(series): forms.cardFill(series, expanded: expanded)
                case .calendarDay: CardLiquidGlassFill()
                case .libraryStatus, .libraryFilter, .historyFilter, .historyCameFrom, .historyJump, .statsYears:
                    ExpandingCardFill(expanded: expanded, ground: Color(.ground))
                }
            } panels: { overlay in
                let series: SeriesOverlay? = if case let .series(series) = overlay { series } else { nil }
                let day: ProfileCalendarDayTarget? = if case let .calendarDay(target) = overlay { target } else { nil }
                forms.panels(series)
                ProfileCalendarDayPopoverOverlay(
                    target: day,
                    calendar: session.calendar,
                    selectedDate: selectedDay(default: day?.date ?? ""),
                    onNavigate: { presentation.close() },
                    onClose: { presentation.close() }
                )
            }
            // However a calendar day closes (Close, the scrim, a swipe, a
            // tap through to a series), the day it showed is forgotten.
            .onChange(of: calendarDayOpen) { _, open in
                if !open { session.selectedCalendarDay = nil }
            }
    }

    private var seriesForms: SeriesOverlayForms {
        SeriesOverlayForms(
            toast: toast,
            onOpenHistory: { onOpenHistory($0.page, $0.series) },
            onClose: { presentation.close() }
        )
    }

    private var calendarDayOpen: Bool {
        if case .calendarDay = presentation.activeTarget { true } else { false }
    }

    private func selectedDay(default date: String) -> Binding<String> {
        Binding(
            get: { session.selectedCalendarDay ?? date },
            set: { session.selectedCalendarDay = $0 }
        )
    }

    @ViewBuilder
    private func libraryStatusSheetView(asSheet: Bool) -> some View {
        if let filters = session.library?.watchingFilters {
            ProfileLibraryStatusSheet(
                filters: filters,
                active: session.libraryFilter ?? session.library?.filter,
                asSheet: asSheet,
                onPick: { nextFilter in
                    presentation.close()
                    session.libraryFilter = nextFilter
                    Task {
                        await session.loadLibrary(
                            model: model,
                            filter: nextFilter,
                            clearFilter: nextFilter == nil
                        )
                    }
                },
                onClose: { presentation.close() }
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
                    presentation.close()
                    Task {
                        if let picked {
                            await session.loadHistory(model: model, from: picked)
                        } else {
                            await session.loadHistory(model: model, clearSource: true)
                        }
                    }
                },
                onClose: { presentation.close() }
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
                    presentation.close()
                    Task { await session.loadHistory(model: model, clearMonth: true) }
                },
                onSelectMonth: { monthKey in
                    presentation.close()
                    Task { await session.loadHistory(model: model, month: monthKey) }
                },
                onClose: { presentation.close() }
            )
        }
    }

    @ViewBuilder
    private func statsYearsSheetView(asSheet: Bool) -> some View {
        if let stats = session.anyStats {
            ProfileStatsYearsSheet(
                years: stats.years,
                selectedYear: session.selectedStatsYear,
                currentYear: session.currentYear,
                asSheet: asSheet,
                onPickYear: { year in
                    presentation.close()
                    session.pickStatsYear(year, model: model)
                },
                onClose: { presentation.close() }
            )
        }
    }

    private func calendarDaySheet(_ target: ProfileCalendarDayTarget) -> some View {
        ProfileCalendarDaySheetView(
            session: session,
            target: target,
            activeDate: selectedDay(default: target.date),
            onClose: { presentation.close() }
        )
    }

    private func calendarDayCardHeader(_ target: ProfileCalendarDayTarget) -> some View {
        let date = session.selectedCalendarDay ?? target.date
        let day = session.calendar?.days.first { $0.date == date }
        return VStack(spacing: 0) {
            HStack(alignment: .center, spacing: Spacing.s12) {
                CloseCircleButton(action: { presentation.close() })

                VStack(alignment: .leading, spacing: 2) {
                    Text(ProfileCalendarDayContent.longHeading(date))
                        .kitFont(.body, weight: .semibold, lineHeight: 24)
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
    }

    @ViewBuilder
    private func calendarDayCardBody(_ target: ProfileCalendarDayTarget, maxContentHeight: CGFloat) -> some View {
        if let calendar = session.calendar {
            ProfileCalendarDayContent(
                calendar: calendar,
                selectedDate: selectedDay(default: target.date),
                showHeader: false,
                asSheet: false,
                maxScrollHeight: max(180, maxContentHeight - Spacing.s16),
                onNavigate: { presentation.close() },
                onDismiss: { presentation.close() }
            )
            .padding(.top, Spacing.s12)
            .padding(.horizontal, Spacing.s16)
            .padding(.bottom, Spacing.s16)
        }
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
                            .kitFont(.body, weight: .semibold, lineHeight: 24)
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
