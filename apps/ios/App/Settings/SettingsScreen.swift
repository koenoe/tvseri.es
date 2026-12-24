import Core
import SwiftUI

/// Settings' page (`SettingsRoute`) in every pose: closed and held tall the
/// list, a section coming in over it; open wide the list as a sidebar and the
/// picked section beside it, as the Library. The bar is the system's: Back,
/// the sidebar's button, a form's Save and Cancel, an opened pass's Sync now.
struct SettingsScreen: View {
    let place: SettingsPlace

    @Environment(\.pose) private var pose

    var body: some View {
        SettingsColumns(place: place, split: LibraryNavigation.layout(for: pose) == .sideBySide)
            .background(Color(.ground).ignoresSafeArea())
            // For VoiceOver and the Back menu; the page draws its own
            .navigationTitle(Text(.settings))
            .toolbarTitleDisplayMode(.inline)
            .toolbar(removing: .title)
            // The Library's own bar (owner, 19 Dec: the system's hard band
            // stood over the passes)
            .libraryTopBar()
            // Minimised by a scroll it takes the safe area with it, and the
            // list beside the page moved along (owner, 19 Dec)
            .toolbarMinimizationBehavior(.never, for: .navigationBar)
            .environment(\.toastCenter, place.toast)
    }
}

/// The list, the sections and the passes' stage. One tree for every pose: a
/// section's own view, its scroll and an opened pass come through a fold.
struct SettingsColumns: View {
    let place: SettingsPlace
    /// Open wide: the list and the section side by side
    let split: Bool

    @Environment(AppModel.self) private var model
    @Environment(\.pose) private var pose
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @Environment(\.signInActions) private var signInActions
    @Environment(\.displayScale) private var displayScale
    @Environment(\.settingsWarmup) private var warmup
    @State private var loadedIdentity: ProfileIdentity?
    @State private var identityFailed = false
    @State private var formActions = SettingsFormActions()
    /// An opened pass on its way over Connected apps
    @State private var flight = PassFlightDriver()
    @State private var room = PassRoom()
    /// How far a finger from the edge has taken a section off the list
    @State private var swipe: CGFloat = 0

    private var navigation: SettingsNavigation { place.navigation }
    private var data: SettingsData { place.data }

    var body: some View {
        let shown = navigation.shown(in: rows.sections)
        let page = navigation.page(split: split) ?? (split ? shown.map(SettingsNavigation.Page.section) : nil)
        SidebarColumns(present: split, hidden: navigation.sidebarHidden) {
            ScrollView {
                VStack(alignment: .leading, spacing: Spacing.s16) {
                    SettingsPageHeader(title: String(localized: .settings))
                        .padding(.horizontal, Spacing.s12)
                    list(shown: shown)
                }
                .padding(.horizontal, Spacing.s12)
                .padding(.top, Spacing.s8)
                    .padding(.bottom, Spacing.s24)
            }
            .librarySidebar()
            .modifier(PassMenuLeaves(width: LibrarySidebarSurface.systemSidebarWidth))
        } page: {
            ZStack(alignment: .top) {
                if !split { index(isCovered: page != nil) }
                if let page {
                    section(page)
                        .modifier(SettingsSwiped(by: swipe))
                        .transition(push(from: .trailing))
                        .id(page)
                }
            }
        }
        .modifier(PassListFades())
        .accessibilityHidden(true, isEnabled: navigation.pass != nil)
        .allowsHitTesting(navigation.pass == nil)
        // Under the stack, so the passes falling away stay whole over the
        // blocks coming up (18 Dec: text over text half-way)
        .background { openedPages }
        .modifier(PassStage(flight: flight, split: split, room: $room, place: place))
        .modifier(SettingsBack(place: place, flight: flight, form: formActions, split: split, isWithin: navigation.goesBack(split: split), sidebarShown: !navigation.sidebarHidden, swipe: $swipe))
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

    // MARK: Parts

    /// Closed and held tall, the list: it stays under a section, so Back
    /// finds it where it was
    private func index(isCovered: Bool) -> some View {
        ScrollView {
            VStack(alignment: .leading, spacing: Spacing.s24) {
                SettingsPageHeader(title: String(localized: .settings))
                list(shown: nil)
            }
            .padding(.horizontal, Spacing.page)
            .padding(.top, Spacing.s16)
            .padding(.bottom, Spacing.s32)
        }
        .modifier(SettingsCovered(isCovered: isCovered, swipe: swipe, reduceMotion: reduceMotion))
        .accessibilityHidden(isCovered)
        .allowsHitTesting(!isCovered)
    }

    /// One view in every pose: only its margins change
    private func section(_ page: SettingsNavigation.Page) -> some View {
        let passes = page == .section(.connectedApps)
        return ScrollView {
            pageView(page)
                // Open wide the passes' column is as wide as a pass opened,
                // and stands where one does
                .frame(maxWidth: split && passes ? PassRoom.besideWidth : .infinity, alignment: .leading)
                .frame(maxWidth: .infinity, alignment: .leading)
                .padding(.horizontal, passes ? room.side : Spacing.page)
                .libraryPageTop(.title)
                .padding(.bottom, Spacing.s32)
        }
        .scrollClipDisabled(passes)
        // As a Library page beside its sidebar: its title level with the bar,
        // nothing over it
        .environment(\.libraryPageLevelWithBar, split && !navigation.sidebarHidden)
        .scrollEdgeEffectHidden(split, for: .top)
    }

    private func list(shown: SettingsSection?) -> some View {
        SettingsList(
            rows: rows,
            split: split,
            shown: shown,
            data: data,
            onOpen: { section in place.navigation.open(section) },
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
            onOpenLicence: { item in place.navigation.openLicence(item.id) },
            askedApp: navigation.askedApp,
            onOpen: { section in place.navigation.open(section) },
            onOpenConnectedApp: { card in place.navigation.openConnectedApp(card) },
            // Pressed again on its way: back
            onOpenPass: { service in flight.turn(to: flight.target == service ? nil : service) },
            onClosePass: { flight.turn(to: nil) }
        )
        .equatable()
    }

    /// Each pass on its way, or open, on its ground, over the whole window
    private var openedPages: some View {
        ZStack {
            PassGrounds(data: data, room: room)
            OnStage(part: .scroll) { id in pageView(.pass(id)) }
            PassUnderBar(data: data, room: room)
        }
        .ignoresSafeArea(.container)
        .accessibilityAction(.escape) { flight.turn(to: nil) }
    }

    private var rows: SettingsRows {
        SettingsRows(signedIn: model.phase == .signedIn, config: model.config)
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
            if !Task.isCancelled { identityFailed = identity == nil }
        }
    }

    // MARK: Motion

    private func push(from edge: Edge) -> AnyTransition {
        reduceMotion ? .opacity : .move(edge: edge).combined(with: .opacity)
    }
}

/// How Settings moves between its pages: its own and a page's.
enum SettingsMotion {
    /// Until `move` has come to rest
    static let slide = Duration.milliseconds(360)

    static func move(reduceMotion: Bool, _ change: () -> Void) {
        withAnimation(reduceMotion ? nil : .snappy(duration: 0.24), change)
    }
}

/// One view for each opened page there is (`PassFlightDriver.onStage`), read
/// here so a page coming or going isn't Settings' own update
private struct OnStage<Page: View>: View {
    let part: PassPart
    @ViewBuilder let page: (String) -> Page

    @Environment(\.passFlight) private var flight

    var body: some View {
        ForEach(flight?.onStage(part) ?? [], id: \.self) { page($0) }
    }
}
