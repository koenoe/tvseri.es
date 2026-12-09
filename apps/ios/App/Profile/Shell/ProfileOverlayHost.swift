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
                        asSheet: true,
                        onClose: {
                            presentation.close()
                        }
                    )
                case let .calendarDay(target):
                    calendarDaySheet(target)
                }
            }
            .overlay { closedRemoteOverlay }
            .overlay { wideRemoteOverlay }
            .overlay { closedHistoryOverlay }
            .overlay { closedSocialOverlay }
            .overlay { wideHistoryOverlay }
            .overlay { closedCalendarDayOverlay }
            .overlay { wideCalendarDayOverlay }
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
        let activeDay = session.calendar?.days.first { $0.date == activeDate.wrappedValue }

        NavigationStack {
            Group {
                if let calendar = session.calendar {
                    ProfileCalendarDayContent(
                        calendar: calendar,
                        selectedDate: activeDate,
                        showHeader: false,
                        asSheet: true,
                        onNavigate: {
                            presentation.close()
                            session.selectedCalendarDay = nil
                        },
                        onDismiss: {
                            presentation.close()
                            session.selectedCalendarDay = nil
                        }
                    )
                    .padding(.horizontal, Spacing.s20)
                    .padding(.top, Spacing.s4)
                    .padding(.bottom, Spacing.s20)
                }
            }
            .background(Color(.groundDeep))
            .containerBackground(.clear, for: .navigation)
            .navigationBarTitleDisplayMode(.inline)
            .sheetChrome()
            .toolbar {
                ToolbarItem(placement: .principal) {
                    VStack(spacing: 1) {
                        Text(ProfileCalendarDayContent.longHeading(activeDate.wrappedValue))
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
                SheetClose {
                    presentation.close()
                    session.selectedCalendarDay = nil
                }
            }
        }
        .presentationDetents([.height(410), .medium, .large])
        .presentationDragIndicator(.visible)
        .duoSheetPlacement()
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
            sizing: { _ in .expandable },
            overlayGrabber: { _ in false },
            onClose: {
                session.selectedCalendarDay = nil
                withAnimation(reduceMotion ? .none : .snappy(duration: 0.25)) {
                    presentation.close()
                }
            }
        ) { item in
            let day = session.calendar?.days.first { $0.date == (session.selectedCalendarDay ?? item.date) }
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
        } content: { _, _ in
            if let calendar = session.calendar {
                ProfileCalendarDayContent(
                    calendar: calendar,
                    selectedDate: activeDate,
                    showHeader: false,
                    asSheet: false,
                    onNavigate: {
                        session.selectedCalendarDay = nil
                        presentation.close()
                    },
                    onDismiss: {
                        session.selectedCalendarDay = nil
                        presentation.close()
                    }
                )
                .padding(.horizontal, Spacing.s16)
                .padding(.bottom, Spacing.s16)
            }
        } background: { _, expanded in
            ZStack {
                CardLiquidGlassFill()
                Color(.groundDeep).opacity(expanded ? 1 : 0.72)
            }
            .animation(reduceMotion ? nil : .snappy(duration: 0.28), value: expanded)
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
