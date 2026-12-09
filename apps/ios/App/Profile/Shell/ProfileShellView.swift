import Core
import SwiftUI
import UIKit

/// Shared Duo-adaptive Profile container used by both `YouScreen` (signed-in
/// owner) and `MemberProfileScreen` (pushed member profile). Keeps a single
/// view tree and per-window `ProfileSession` across Closed, Tall, and Wide poses.
struct ProfileShellView: View {
    @Bindable var session: ProfileSession
    @Binding var section: YouSection
    var onOpenSettings: () -> Void = {}

    @Environment(AppModel.self) private var model
    @Environment(\.pose) private var pose
    @Environment(\.kitWide) private var kitWide
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    @State private var toast = ToastCenter()
    @FocusState private var pageFieldFocused: Bool
    @State private var keyboardHeight: CGFloat = 0
    /// The reload a write asked for, waiting for the writes to stop coming.
    @State private var writeReload: Task<Void, Never>?
    @State private var presentation = DuoPresentationCoordinator<ProfileOverlay>(
        surface: { target, pose, wide in
            switch target {
            case .remote, .history, .calendarDay:
                switch pose {
                case .tall: .sheet
                case .closed: .card
                case .wide: wide ? .panel : .card
                }
            case .social, .libraryStatus, .historyCameFrom, .historyJump, .statsYears:
                pose == .closed ? .card : .sheet
            }
        },
        asyncTransition: { updates in
            withAnimation(.snappy(duration: 0.25), updates)
        }
    )

    var body: some View {
        let subpage = section != .overview
        let shellGap: CGFloat = subpage ? Spacing.s24 : (pose == .wide ? Spacing.s48 : Spacing.s20)
        let mainGap: CGFloat = subpage ? Spacing.s24 : (pose == .wide ? Spacing.s48 : Spacing.s32)

        ScrollViewReader { proxy in
            ScrollView {
                VStack(alignment: .leading, spacing: shellGap) {
                    // One tree: the real header on a placeholder identity
                    // until the profile answers (`ProfileHeaderPlaceholder`).
                    let identity = session.identity
                    let shown = identity ?? ProfileHeaderPlaceholder.identity(
                        username: session.username,
                        owner: session.isOwnProfile(model: model)
                    )
                    ProfileHeaderView(
                        identity: shown,
                        watchesOn: identity == nil ? shown.watchesOn : session.watchesOn,
                        watchesOnExtra: identity == nil ? shown.watchesOnExtra : session.watchesOnExtra,
                        compact: subpage,
                        isTogglingFollow: session.isTogglingFollow,
                        onToggleFollow: {
                            Task {
                                let ok = await session.toggleFollow(model: model)
                                if !ok {
                                    toast.show("Couldn’t update follow.", isError: true)
                                }
                            }
                        },
                        onSelectCircle: {
                            section = .circle
                        },
                        onSelectOverview: {
                            section = .overview
                        },
                        onOpenSettings: onOpenSettings
                    )
                    .placeholderState(identity == nil)
                    .recordsSnapshotFrame("profile-header")
                    .snapshotFramePrefix(identity == nil ? "placeholder-" : "")
                    .padding(.horizontal, Spacing.page)
                    .padding(.top, Spacing.s16)

                    VStack(alignment: .leading, spacing: mainGap) {
                        ProfileSectionBar(selection: $section)
                            .padding(.horizontal, Spacing.page)

                        sectionBody
                    }
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                .padding(.bottom, Spacing.s64)
            }
            .contentMargins(.bottom, pageFieldFocused ? keyboardHeight : 0, for: .scrollContent)
            .onKeyboardFrameChange { frame in
                keyboardHeight = KeyboardFrame.overlap(frame, in: KeyboardFrame.keyWindow?.bounds ?? .zero)
            }
            .onChange(of: pageFieldFocused && keyboardHeight > 0) { _, covering in
                guard covering else { return }
                withAnimation(reduceMotion ? nil : .snappy(duration: 0.25)) {
                    proxy.scrollTo(ProfilePageField.id, anchor: ProfilePageField.anchor)
                }
            }
        }
        // Kept for Search: its keyboard never moves the page behind it. A
        // page's own field is kept clear by hand instead (`ProfilePageField`).
        .ignoresSafeArea(.keyboard)
        .background(Color(.ground))
        .scrollIndicators(.hidden)
        .scrollDismissesKeyboard(.interactively)
        .scrollDisabled(presentation.inPageTarget != nil)
        .modifier(
            ProfileOverlayHost(
                presentation: presentation,
                session: session,
                toast: toast,
                onOpenHistory: { page, series in
                    openRemoteHistory(page: page, series: series)
                }
            )
        )
        .task(id: session.username) {
            session.hydrateSection(profileSection(for: section), model: model)
            await loadActiveSection(force: false)
        }
        .onChange(of: section) { _, nextSection in
            session.hydrateSection(profileSection(for: nextSection), model: model)
            Task { await loadActiveSection(force: false) }
        }
        .onChange(of: model.profileStore.mutationGeneration) { _, _ in
            // A run of writes (marking episode after episode) reloads once,
            // after the last, as Home does; never joining a read already out,
            // which may predate the write.
            writeReload?.cancel()
            writeReload = Task {
                try? await Task.sleep(for: HomeViewer.writeReloadDelay)
                guard !Task.isCancelled else { return }
                await loadActiveSection(force: true)
            }
        }
        .onDisappear {
            writeReload?.cancel()
        }
    }

    @ViewBuilder
    private var sectionBody: some View {
        switch section {
        case .overview:
            ProfileOverviewView(
                session: session,
                toast: toast,
                onSelectSection: { section = $0 },
                onOpenLibrary: { shelf, withFilter in
                    openLibrary(shelf: shelf, withFilter: withFilter)
                },
                onOpenRemote: { seriesID, title, poster, backdrop, color, frame in
                    openRemote(seriesID: seriesID, title: title, poster: poster, backdrop: backdrop, color: color, frame: frame)
                },
                onOpenRemoteFromMenu: { seriesID, title, poster, backdrop, color in
                    openRemote(seriesID: seriesID, title: title, poster: poster, backdrop: backdrop, color: color, frame: .zero, fromContextMenu: true)
                },
                onOpenHistory: { seriesID, title, poster, backdrop, color in
                    openHistory(seriesID: seriesID, title: title, poster: poster, backdrop: backdrop, color: color)
                }
            )
        case .calendar:
            ProfileCalendarView(
                session: session,
                onSelectSection: { targetSection in
                    section = targetSection
                },
                onOpenDay: { date, frame in
                    openCalendarDay(date: date, frame: frame)
                }
            )
        case .library:
            ProfileLibraryView(
                session: session,
                toast: toast,
                onOpenStatus: { openOverlay(.libraryStatus) },
                onOpenRemote: { tile, frame in
                    openRemote(
                        seriesID: tile.id,
                        title: tile.title,
                        poster: tile.poster,
                        backdrop: "",
                        color: "",
                        frame: frame
                    )
                },
                findFocus: $pageFieldFocused
            )
        case .history:
            ProfileHistoryView(
                session: session,
                toast: toast,
                onOpenCameFrom: { openOverlay(.historyCameFrom) },
                onOpenJump: { openOverlay(.historyJump) },
                onOpenRemote: { row, frame in
                    openRemote(
                        seriesID: row.seriesId,
                        title: row.title,
                        poster: row.poster,
                        backdrop: "",
                        color: row.backdropColor,
                        frame: frame
                    )
                }
            )
        case .circle:
            ProfileCircleView(session: session, toast: toast)
        case .stats:
            ProfileStatsView(
                session: session,
                toast: toast,
                onOpenYears: { openOverlay(.statsYears) }
            )
        }
    }

    private func profileSection(for tab: YouSection) -> ProfileSection {
        switch tab {
        case .overview: .overview
        case .calendar: .calendar
        case .library: .library
        case .history: .history
        case .circle: .circle
        case .stats: .stats
        }
    }

    /// `force` is a reload after a write: it never joins a read in flight.
    private func loadActiveSection(force: Bool) async {
        // The header's identity rides on Overview's answer: a subpage starts
        // its own read beside that one, never after it.
        if session.identity == nil && section != .overview && section != .stats {
            async let identityLoad: Void = session.loadOverview(model: model, force: false)
            await loadSection(force: force)
            await identityLoad
        } else {
            await loadSection(force: force)
        }
    }

    private func loadSection(force: Bool) async {
        let joining = !force
        switch section {
        case .overview: await session.loadOverview(model: model, force: force, joining: joining)
        case .calendar: await session.loadCalendar(model: model, force: force, joining: joining)
        case .library:
            if force || session.library == nil || session.isStale(.library, model: model) {
                await session.loadLibrary(model: model, joining: joining)
            }
        case .history:
            if force || session.history == nil || session.isStale(.history, model: model) {
                await session.loadHistory(model: model, joining: joining)
            }
        case .circle: await session.loadCircle(model: model, force: force, joining: joining)
        case .stats: await session.loadStats(model: model, force: force, joining: joining)
        }
    }

    private func openLibrary(shelf: ProfileLibrary.Shelf, withFilter: ProfileLibrary.WithFilter?) {
        session.libraryShelf = shelf
        session.libraryFilter = nil
        session.libraryFromLetter = nil
        session.libraryQuery = ""
        session.librarySort = nil
        session.libraryWith = withFilter
        session.libraryBeforeCount = 0
        section = .library
        Task {
            await session.loadLibrary(model: model, shelf: shelf, withFilter: withFilter)
        }
    }

    private func openOverlay(_ overlay: ProfileOverlay) {
        withAnimation(reduceMotion ? .none : .snappy(duration: 0.24)) {
            presentation.open(overlay)
        }
    }

    private func openRemote(
        seriesID: Int,
        title: String,
        poster: String,
        backdrop: String,
        color: String,
        frame: CGRect,
        fromContextMenu: Bool = false
    ) {
        let page = SeriesPage(id: seriesID, region: session.region, model: model)
        let placeholder = placeholderSeries(id: seriesID, title: title, poster: poster, backdrop: backdrop, color: color)
        let target = ProfileRemoteTarget(
            seriesID: seriesID,
            title: title,
            anchorFrame: frame,
            page: page,
            fallbackSeries: placeholder
        )
        Task { await page.load() }
        withAnimation(reduceMotion ? .none : .snappy(duration: 0.24)) {
            presentation.open(.remote(target), after: fromContextMenu ? .milliseconds(180) : .zero)
        }
    }

    private func openHistory(
        seriesID: Int,
        title: String,
        poster: String,
        backdrop: String,
        color: String
    ) {
        let page = SeriesPage(id: seriesID, region: session.region, model: model)
        let placeholder = placeholderSeries(id: seriesID, title: title, poster: poster, backdrop: backdrop, color: color)
        Task { await page.load() }
        openRemoteHistory(page: page, series: placeholder, afterContextMenu: true)
    }

    private func placeholderSeries(
        id: Int,
        title: String,
        poster: String,
        backdrop: String,
        color: String
    ) -> Series {
        var series = Series.placeholder(ground: color, id: id)
        series.title = title
        series.art.poster = poster
        series.art.backdrop = backdrop
        return series
    }

    private func openCalendarDay(date: String, frame: CGRect) {
        session.selectedCalendarDay = date
        withAnimation(reduceMotion ? .none : .snappy(duration: 0.24)) {
            presentation.open(.calendarDay(ProfileCalendarDayTarget(date: date, anchorFrame: frame)))
        }
    }

    private func openRemoteHistory(page: SeriesPage, series: Series, afterContextMenu: Bool = false) {
        let target = ProfileHistoryTarget(page: page, fallbackSeries: series)
        let hadRemotePanel: Bool = if case .remote = presentation.inPageTarget { true } else { false }
        withAnimation(reduceMotion ? .none : .snappy(duration: 0.25)) {
            presentation.open(
                .history(target),
                dismissFirst: hadRemotePanel,
                after: afterContextMenu ? .milliseconds(180) : .zero
            )
        }
    }
}
