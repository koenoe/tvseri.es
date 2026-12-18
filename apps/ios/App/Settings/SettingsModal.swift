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
    /// What every form shares: the answers, and what an opened pass keeps
    let place: SettingsPlace
    let onClose: () -> Void

    @Environment(AppModel.self) private var model
    @Environment(\.pose) private var pose
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @Environment(\.signInActions) private var signInActions
    @Environment(\.displayScale) private var displayScale
    @Environment(\.settingsWarmup) private var warmup
    @State private var loadedIdentity: ProfileIdentity?
    @State private var identityFailed = false
    @State private var formActions = SettingsFormActions()
    @State private var heading = SettingsHeading()
    /// An opened pass on its way over Connected apps
    @State private var flight = PassFlightDriver()
    @State private var room = PassRoom()
    @Environment(\.cardBleed) private var cardBleed

    private var data: SettingsData { place.data }

    var body: some View {
        VStack(spacing: 0) {
            SettingsHeader(
                title: pageName ?? String(localized: .settings),
                isOnPage: pageName != nil,
                leading: navigation.leading(split: split),
                sidebar: split ? SettingsHeader.Sidebar(shown: !navigation.sidebarHidden) { navigation.toggleSidebar() } : nil,
                onClose: onClose,
                onBack: back
            )
            .zIndex(1)
            if split {
                splitBody
            } else {
                stackedBody
            }
        }
        .modifier(PassStage(flight: flight, split: split, room: $room, bleed: cardBleed, navigation: $navigation, keep: place.passKeep) { grounds })
        .environment(\.settingsFormActions, formActions)
        .environment(\.settingsHeading, heading)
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
                scroll(page) { pageView(page) }
                    .transition(push(from: .trailing))
                    .id(page)
            } else {
                scroll(nil) { list(shown: nil) }
                    .transition(push(from: .leading))
            }
        }
        .modifier(underPasses)
    }

    /// The list under an opened pass: cut at the card, out of reach, the
    /// pass's page under it: the falling passes go over the rising blocks
    private var underPasses: some ViewModifier {
        UnderPasses(room: room, radius: cardBleed == nil ? 0 : 34, isOpen: navigation.pass != nil) { openedPages }
    }

    /// Each pass on its way, or open, under the list: the whole screen of a
    /// closed card or open wide, the whole sheet held tall
    private var openedPages: some View {
        ZStack {
            OnStage(part: .scroll) { id in pageView(.pass(id)) }
            PassUnderBar(apps: data.connectedApps, room: room)
                .padding(.trailing, room.pageBleed.trailing - room.bleed.trailing)
                .clipShape(.rect)
        }
        .padding(.top, -(room.header + room.bleed.top))
        .padding(.leading, -room.pageBleed.leading)
        .padding(.trailing, -room.pageBleed.trailing)
        .padding(.bottom, -room.pageBleed.bottom)
        .accessibilityAction(.escape) { flight.turn(to: nil) }
    }

    /// What they stand on, under the list and the bar
    private var grounds: some View {
        PassGrounds(apps: data.connectedApps, room: room)
            // As wide as the window, and cut where the tab draws the rest
            .padding(.trailing, room.pageBleed.trailing - room.bleed.trailing)
            .clipShape(.rect)
            .padding(.top, -room.pageBleed.top)
            .padding(.leading, -room.pageBleed.leading)
            .padding(.trailing, -room.pageBleed.trailing)
            .padding(.bottom, -room.pageBleed.bottom)
            .modifier(PassFillsBackdrop(flight: flight, apps: data.connectedApps, room: room))
    }

    /// Open wide: the sidebar and, beside it, the picked section.
    private var splitBody: some View {
        let shown = navigation.shown(in: rows.sections)
        let page = navigation.page(split: true) ?? shown.map(SettingsNavigation.Page.section)
        let hidden = navigation.sidebarHidden
        let passes = page == .section(.connectedApps)
        return SidebarColumns(present: true, hidden: hidden) {
            ScrollView {
                list(shown: shown)
                    .padding(.horizontal, Spacing.s12)
                    .padding(.top, Spacing.s8)
                    .padding(.bottom, Spacing.s24)
            }
            .modifier(PassMenuLeaves(width: LibrarySidebarSurface.systemSidebarWidth))
        } page: {
            ScrollView {
                if let page {
                    // The passes' column is as wide as a pass opened
                    pageView(page)
                        .frame(maxWidth: passes ? PassRoom.besideWidth : .infinity, alignment: .leading)
                        .frame(maxWidth: .infinity)
                        .padding(.horizontal, Spacing.s24)
                        .padding(.top, Spacing.s16)
                        .padding(.bottom, 40)
                        .id(page)
                }
            }
            .scrollClipDisabled(passes)
            .overlay(alignment: .leading) {
                if !hidden {
                    Rectangle()
                        .fill(.white.opacity(0.08))
                        .frame(width: 0.5)
                        .accessibilityHidden(true)
                        .modifier(PassGivesWay())
                }
            }
        }
        // The list put away slides out past the card's edge
        .modifier(underPasses)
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
            onOpenConnectedApp: { card in navigation.openConnectedApp(card) },
            onHowItWorks: { navigation.openHowItWorks() },
            // Pressed again on its way: back
            onOpenPass: { service in flight.turn(to: flight.target == service ? nil : service) },
            onClosePass: { flight.turn(to: nil) }
        )
        .equatable()
    }

    /// The stacked forms' column: the board's 28 in the closed card, the
    /// page margin held tall; the passes' own on Connected apps, which
    /// holds still under an opened pass.
    private func scroll(_ page: SettingsNavigation.Page?, @ViewBuilder _ content: () -> some View) -> some View {
        let passes = page == .section(.connectedApps)
        return ScrollView {
            content()
                .padding(.horizontal, passes ? room.side : pose == .closed ? 28 : Spacing.page)
                .padding(.top, Spacing.s16)
                .padding(.bottom, Spacing.s32)
        }
        .scrollClipDisabled(passes)
    }

    private var rows: SettingsRows {
        SettingsRows(signedIn: model.phase == .signedIn, config: model.config)
    }

    /// The name the page has as its heading; nil for the list, and for the
    /// section beside it open wide
    private var pageName: String? {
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
        return nil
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

    /// An opened pass moves itself; any other page slides back
    private func back() {
        if flight.target != nil { flight.turn(to: nil) } else { move { navigation.back() } }
    }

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
    /// Until `move` has come to rest
    static let slide = Duration.milliseconds(360)

    static func move(reduceMotion: Bool, _ change: () -> Void) {
        withAnimation(reduceMotion ? nil : .snappy(duration: 0.24), change)
    }
}
