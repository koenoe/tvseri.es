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

    @FocusState private var pageFieldFocused: Bool
    @State private var keyboardHeight: CGFloat = 0
    /// The shell's own overlays and toast, on its session.
    @State private var presenter: ProfilePresenter
    @State private var libraryControls = ProfileLibraryControls()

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
                    ProfileSessionHeader(
                        session: session,
                        toast: toast,
                        compact: subpage,
                        onSelectCircle: { section = .circle },
                        onSelectOverview: { section = .overview },
                        onOpenSettings: onOpenSettings
                    )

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
                },
                onOpenHistory: { row in
                    presenter.openHistory(seriesID: row.seriesId, title: row.title, poster: row.poster, backdrop: "", color: row.backdropColor, model: model)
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

    private func loadActiveSection(force: Bool) async {
        await session.loadWithIdentity(profileSection(for: section), model: model, force: force)
    }

    private func openLibrary(shelf: ProfileLibrary.Shelf, withFilter: ProfileLibrary.WithFilter?) {
        section = .library
        Task {
            await session.selectShelf(shelf, withFilter: withFilter, model: model)
        }
    }
}
