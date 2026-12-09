import Core
import SwiftUI
import UIKit

/// A member's profile (`MemberProfileScreen`, pushed from Circle or Search)
/// with the web's six tabs. Keeps a single view tree, its `ProfileSession`
/// and its presentation host (`ProfilePresenter`) across Closed, Tall and
/// Wide poses. The owner's own pages live in the Library tab.
struct ProfileShellView: View {
    @Bindable var session: ProfileSession
    @Binding var section: YouSection
    var onOpenSettings: () -> Void = {}

    @Environment(AppModel.self) private var model
    @Environment(\.pose) private var pose
    @Environment(\.kitWide) private var kitWide
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    @State private var presenter: ProfilePresenter
    @State private var libraryControls = ProfileLibraryControls()
    @FocusState private var pageFieldFocused: Bool
    @State private var keyboardHeight: CGFloat = 0

    init(session: ProfileSession, section: Binding<YouSection>, onOpenSettings: @escaping () -> Void = {}) {
        self.session = session
        self._section = section
        self.onOpenSettings = onOpenSettings
        self._presenter = State(initialValue: ProfilePresenter(session: session))
    }

    private var toast: ToastCenter { presenter.toast }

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
        .scrollDisabled(presenter.presentation.inPageTarget != nil)
        .profilePresenter(presenter)
        // A shell handed another member's session starts a host of its own.
        .onChange(of: ObjectIdentifier(session)) { _, _ in
            presenter = ProfilePresenter(session: session)
        }
        .task(id: session.username) {
            session.hydrateSection(profileSection(for: section), model: model)
            await loadActiveSection(force: false)
        }
        .onChange(of: section) { _, nextSection in
            // A section left behind keeps no select mode or open Find.
            libraryControls.reset()
            session.hydrateSection(profileSection(for: nextSection), model: model)
            Task { await loadActiveSection(force: false) }
        }
        // A mark moves its series between lanes from the store; a bulk write
        // places none, so the page showing reads again.
        .onChange(of: model.profileStore.bulkGeneration) { _, _ in
            Task { await loadActiveSection(force: true) }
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
                    presenter.openRemote(seriesID: seriesID, title: title, poster: poster, backdrop: backdrop, color: color, frame: frame, model: model)
                },
                onOpenRemoteFromMenu: { seriesID, title, poster, backdrop, color in
                    presenter.openRemote(seriesID: seriesID, title: title, poster: poster, backdrop: backdrop, color: color, fromContextMenu: true, model: model)
                },
                onOpenHistory: { seriesID, title, poster, backdrop, color in
                    presenter.openHistory(seriesID: seriesID, title: title, poster: poster, backdrop: backdrop, color: color, model: model)
                }
            )
        case .calendar:
            ProfileCalendarView(
                session: session,
                onSelectSection: { targetSection in
                    section = targetSection
                },
                onOpenDay: { date, frame in
                    presenter.openCalendarDay(date: date, frame: frame)
                }
            )
        case .library:
            ProfileLibraryView(
                session: session,
                controls: libraryControls,
                toast: toast,
                onOpenStatus: { presenter.open(.libraryStatus) },
                onOpenRemote: { tile, frame in
                    presenter.openRemote(
                        seriesID: tile.id,
                        title: tile.title,
                        poster: tile.poster,
                        backdrop: "",
                        color: "",
                        frame: frame,
                        model: model
                    )
                },
                findFocus: $pageFieldFocused
            )
        case .history:
            ProfileHistoryView(
                session: session,
                toast: toast,
                onOpenCameFrom: { presenter.open(.historyCameFrom) },
                onOpenJump: { presenter.open(.historyJump) },
                onOpenRemote: { row, frame in
                    presenter.openRemote(
                        seriesID: row.seriesId,
                        title: row.title,
                        poster: row.poster,
                        backdrop: "",
                        color: row.backdropColor,
                        frame: frame,
                        model: model
                    )
                }
            )
        case .circle:
            ProfileCircleView(session: session, toast: toast)
        case .stats:
            ProfileStatsView(
                session: session,
                toast: toast,
                onOpenYears: { presenter.open(.statsYears) }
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
        section = .library
        Task {
            await session.selectShelf(shelf, withFilter: withFilter, model: model)
        }
    }
}
