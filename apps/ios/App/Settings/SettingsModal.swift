import Core
import SwiftUI

/// Settings, a modal from the app-wide gear: closed the bar-clearing card,
/// held tall the sheet, open wide the full-width card with the list as a
/// sidebar and the picked section beside it. One navigation state for every
/// form (`SettingsNavigation`, held by the shell), so a fold keeps the
/// viewer's place; the leading × closes Settings back to where it opened.
struct SettingsModal: View {
    @Binding var navigation: SettingsNavigation
    /// Open wide: the sidebar and the section side by side.
    let split: Bool
    let onClose: () -> Void

    @Environment(AppModel.self) private var model
    @Environment(\.pose) private var pose
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @Environment(\.signInActions) private var signInActions
    @Environment(\.displayScale) private var displayScale
    @Environment(\.settingsWarmup) private var warmup
    @State private var loadedIdentity: ProfileIdentity?
    @State private var identityFailed = false
    @State private var data = SettingsData()
    @State private var formActions = SettingsFormActions()

    var body: some View {
        VStack(spacing: 0) {
            SettingsHeader(
                title: title,
                leading: navigation.leading(split: split),
                sidebar: split ? SettingsHeader.Sidebar(shown: !navigation.sidebarHidden) { navigation.toggleSidebar() } : nil,
                onClose: onClose,
                onBack: { move { navigation.back() } }
            )
            if split {
                splitBody
            } else {
                stackedBody
            }
        }
        .environment(\.settingsFormActions, formActions)
        // Before the first frame, so the answers kept in memory paint at once.
        .onAppear {
            guard !warmup else { return }
            data.logos = ServiceLogoWarm(pose: pose, displayScale: displayScale)
            data.paint(model)
        }
        .task(id: model.me?.username) {
            guard !warmup else { return }
            await loadIdentity()
        }
        .task(id: model.phase) {
            guard !warmup else { return }
            await data.load(model)
        }
    }

    // MARK: Forms

    /// Closed and held tall: the list, or the pushed page over it.
    private var stackedBody: some View {
        ZStack(alignment: .top) {
            if let page = navigation.page(split: false) {
                scroll { pageView(page) }
                    .transition(push(from: .trailing))
                    .id(page)
            } else {
                scroll { list(shown: nil) }
                    .transition(push(from: .leading))
            }
        }
        .clipped()
    }

    /// Open wide: the sidebar and, beside it, the picked section.
    private var splitBody: some View {
        let shown = navigation.shown(in: rows.sections)
        let page = navigation.page(split: true) ?? shown.map(SettingsNavigation.Page.section)
        let hidden = navigation.sidebarHidden
        return HStack(alignment: .top, spacing: 0) {
            // Put away, the list stays made: its column closes to nothing
            // with the list at its own width sliding out at the leading
            // edge (the Library's look). Removed, its teardown landed in the
            // spring's last frame and dropped it (17 Dec).
            ScrollView {
                list(shown: shown)
                    .padding(.horizontal, Spacing.s12)
                    .padding(.top, Spacing.s8)
                    .padding(.bottom, Spacing.s24)
            }
            .frame(width: LibrarySidebarSurface.systemSidebarWidth)
            .frame(width: hidden ? 0 : LibrarySidebarSurface.systemSidebarWidth, alignment: .trailing)
            .clipped()
            .opacity(reduceMotion && hidden ? 0 : 1)
            .accessibilityHidden(hidden)
            .allowsHitTesting(!hidden)

            ScrollView {
                if let page {
                    pageView(page)
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .padding(.horizontal, Spacing.s24)
                        .padding(.top, Spacing.s16)
                        .padding(.bottom, 40)
                        .id(page)
                }
            }
            .overlay(alignment: .leading) {
                if !navigation.sidebarHidden {
                    Rectangle()
                        .fill(.white.opacity(0.08))
                        .frame(width: 0.5)
                        .accessibilityHidden(true)
                }
            }
        }
        .clipped()
        .animation(SidebarMotion.animation(reduceMotion: reduceMotion), value: navigation.sidebarHidden)
    }

    // MARK: Parts

    private func list(shown: SettingsSection?) -> some View {
        SettingsList(
            rows: rows,
            split: split,
            shown: shown,
            data: data,
            onOpen: { section in navigation.open(section) },
            onSignIn: { signInActions.ask() }
        )
        .equatable()
    }

    private func pageView(_ page: SettingsNavigation.Page) -> some View {
        SettingsPageView(
            page: page,
            identity: identity,
            identityFailed: identityFailed,
            data: data,
            onOpenLicence: { item in navigation.openLicence(item.id) },
            askedApp: navigation.askedApp,
            onOpen: { section in navigation.open(section) },
            onHowItWorks: { navigation.openHowItWorks() }
        )
        .equatable()
    }

    /// The stacked forms' column: the board's 28 in the closed card, the
    /// page margin held tall.
    private func scroll(@ViewBuilder _ content: () -> some View) -> some View {
        ScrollView {
            content()
                .padding(.horizontal, pose == .closed ? 28 : Spacing.page)
                .padding(.top, Spacing.s16)
                .padding(.bottom, Spacing.s32)
        }
    }

    private var rows: SettingsRows {
        SettingsRows(signedIn: model.phase == .signedIn, config: model.config)
    }

    private var title: String {
        if case let .licence(id) = navigation.page(split: split),
           let item = Acknowledgement.all.first(where: { $0.id == id }) {
            return item.name
        }
        if case .howItWorks = navigation.page(split: split), let words = data.connectedApps?.howItWorks {
            return words.title
        }
        if !split, case let .section(section) = navigation.page(split: false) {
            return section.title
        }
        return String(localized: .settings)
    }

    // MARK: Identity

    /// The member's identity from their profile (member since, episodes):
    /// the one You already holds, read again in the background.
    private var identity: ProfileIdentity? {
        loadedIdentity ?? model.me.flatMap { model.cached(.profileOverview(username: $0.username))?.identity }
    }

    private func loadIdentity() async {
        guard model.phase == .signedIn, let username = model.me?.username else { return }
        do {
            loadedIdentity = try await model.load(.profileOverview(username: username)).identity
            identityFailed = false
        } catch {
            identityFailed = identity == nil
        }
    }

    // MARK: Motion

    private func move(_ change: () -> Void) {
        SettingsMotion.move(reduceMotion: reduceMotion, change)
    }

    /// The page comes in from the trailing edge and the list steps aside
    /// to the leading one; back reverses both.
    private func push(from edge: Edge) -> AnyTransition {
        reduceMotion ? .opacity : .move(edge: edge).combined(with: .opacity)
    }

}

/// How Settings moves between its pages: the modal's own and a page's.
enum SettingsMotion {
    static func move(reduceMotion: Bool, _ change: () -> Void) {
        withAnimation(reduceMotion ? nil : .snappy(duration: 0.24), change)
    }
}
