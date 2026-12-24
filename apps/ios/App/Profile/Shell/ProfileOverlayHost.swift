import Core
import SwiftUI

extension View {
    /// Hosts `presenter`'s overlays and toast over this view and hands it to
    /// the pages inside.
    func profilePresenter(_ presenter: ProfilePresenter) -> some View {
        modifier(ProfileOverlayHost(presenter: presenter))
    }
}

/// A profile screen's overlays (a series' Remote and watch history, a
/// calendar day, the Filter sheets) through the shared `DuoOverlayHost`.
private struct ProfileOverlayHost: ViewModifier {
    let presenter: ProfilePresenter

    @Environment(AppModel.self) private var model

    private var session: ProfileSession { presenter.session }
    private var presentation: OverlayPresenter<ProfileOverlay> { presenter.presentation }

    func body(content: Content) -> some View {
        let toast = presenter.toast
        let forms = seriesForms
        content
            .environment(presenter)
            .environment(\.toastCenter, toast)
            .duoOverlays(presentation, toast: toast) { overlay in
                switch overlay {
                case let .series(series): forms.sheet(series)
                case let .calendarDay(target): calendarDaySheet(target)
                case let .filter(filter): filterSheet(filter, asSheet: true)
                }
            } cardHeader: { overlay in
                switch overlay {
                case let .series(series): forms.cardHeader(series)
                case let .calendarDay(target): calendarDayCardHeader(target)
                case let .filter(filter):
                    OverlayHeader(title: "Filter", onClose: { presentation.close() }) {
                        if let reset = session.filterReset(for: filter, model: model) {
                            LibraryFilterResetButton(reset: reset)
                        }
                    }
                }
            } cardBody: { overlay, maxContentHeight in
                switch overlay {
                case let .series(series): forms.cardBody(series, maxContentHeight: maxContentHeight)
                case let .calendarDay(target): calendarDayCardBody(target, maxContentHeight: maxContentHeight)
                case let .filter(filter): filterSheet(filter, asSheet: false)
                }
            } cardFill: { overlay, expanded in
                switch overlay {
                case let .series(series): forms.cardFill(series, expanded: expanded)
                case .calendarDay: CardLiquidGlassFill()
                case .filter: ExpandingCardFill(expanded: expanded, ground: Color(.ground))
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
            // A long-press menu's Open Remote, from the pages and the
            // overlays alike (a calendar day's tickets).
            .environment(\.openSeriesRemote) { tile in
                presenter.openRemote(tile, model: model)
            }
    }

    private var seriesForms: SeriesOverlayForms {
        SeriesOverlayForms(
            toast: presenter.toast,
            onOpenHistory: { presenter.openHistory(page: $0.page, series: $0.series) },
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
    private func filterSheet(_ filter: ProfileOverlay.Filter, asSheet: Bool) -> some View {
        // The closed card has Reset in its own header.
        let reset = asSheet ? session.filterReset(for: filter, model: model) : nil
        let close = { presentation.close() }
        switch filter {
        case .library: LibraryListFilterSheet(session: session, asSheet: asSheet, reset: reset, onClose: close)
        case .history: LibraryHistoryFilterSheet(session: session, asSheet: asSheet, reset: reset, onClose: close)
        case .calendarMonths: LibraryCalendarMonthsSheet(session: session, asSheet: asSheet, onClose: close)
        case .statsYears: ProfileStatsYearsSheet(session: session, asSheet: asSheet, onClose: close)
        case .circle: LibraryCircleFilterSheet(session: session, asSheet: asSheet, onClose: close)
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
                onNavigate: { presentation.close() }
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
                        onNavigate: onClose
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
