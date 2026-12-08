import Core
import SwiftUI

/// The app, signed in or out:
/// - Signed out: Home · Discover in one pill + detached Search circle
/// - Signed in: Home · Discover · You in one pill + detached Search circle
/// (`Search-redesign.dc.html`). Settings and session messages hang here above
/// the tabs so a tab switch never drops one.
struct ShellView: View {
    @Environment(AppModel.self) private var model
    @Environment(\.pose) private var pose
    @Environment(\.legibilityWeight) private var legibility
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var tab = AppTab.home
    @State private var youSection = YouSection.overview
    @State private var settingsPresentation = DuoPresentationCoordinator<ShellSheet> { _, pose, _ in
        pose == .closed ? .card : .sheet
    }
    @State private var search = SearchState()
    @State private var homePath = NavigationPath()
    @State private var discoverPath = NavigationPath()
    @State private var youPath = NavigationPath()
    @State private var tabLeadingInset: CGFloat = 0
    @State private var tabTrailingInset: CGFloat = 0

    var body: some View {
        let signedIn = model.phase == .signedIn
        @Bindable var settingsPresentation = settingsPresentation

        ZStack {
            TabView(selection: tabSelection) {
                Tab(value: AppTab.home) {
                    HomeRoot(
                        path: $homePath,
                        onOpenYou: { openYou($0) }
                    )
                    .onGeometryChange(for: EdgeInsets.self) { $0.safeAreaInsets } action: { insets in
                        guard tab == .home else { return }
                        updateTabInsets(insets)
                    }
                } label: {
                    Label(tab: .tabHome, glyph: AppTab.home.glyph, bold: bold)
                }
                Tab(value: AppTab.discover) {
                    DiscoverRoot(path: $discoverPath)
                        .onGeometryChange(for: EdgeInsets.self) { $0.safeAreaInsets } action: { insets in
                            guard tab == .discover else { return }
                            updateTabInsets(insets)
                        }
                } label: {
                    Label(tab: .tabDiscover, glyph: AppTab.discover.glyph, bold: bold)
                }
                if signedIn {
                    Tab(value: AppTab.you) {
                        YouRoot(section: $youSection, path: $youPath) {
                            withAnimation(reduceMotion ? .none : .snappy(duration: 0.25)) {
                                settingsPresentation.open(.settings)
                            }
                        }
                        .onGeometryChange(for: EdgeInsets.self) { $0.safeAreaInsets } action: { insets in
                            guard tab == .you else { return }
                            updateTabInsets(insets)
                        }
                    } label: {
                        Label(tab: .tabYou, glyph: AppTab.you.glyph, bold: bold)
                    }
                }
                if #available(iOS 27.0, *) {
                    Tab(value: AppTab.search, role: .prominent) {
                        Color.clear
                    } label: {
                        Label(tab: .tabSearch, glyph: AppTab.search.glyph, bold: bold)
                    }
                } else {
                    Tab(value: AppTab.search, role: .search) {
                        Color.clear
                    } label: {
                        Label(tab: .tabSearch, glyph: AppTab.search.glyph, bold: bold)
                    }
                }
            }
            .tabBarMinimizeBehavior(.onScrollDown)
            .scrollDisabled(search.isOpen || settingsPresentation.cardTarget != nil)
            .environment(\.searchOverlayOpen, search.isOpen)

            if search.isOpen {
                SearchOverlay(
                    search: search,
                    leadingBarInset: tabLeadingInset,
                    trailingBarInset: tabTrailingInset
                ) { id, title, poster, year in
                    openFromSearch(id: id, title: title, poster: poster, year: year)
                }
                .transition(.opacity)
                .zIndex(50)
            }

            ClosedBottomCard(
                item: settingsPresentation.cardTarget,
                sizing: { _ in .large },
                trailingBarInset: tabTrailingInset,
                onClose: {
                    withAnimation(reduceMotion ? .none : .snappy(duration: 0.25)) {
                        settingsPresentation.close()
                    }
                }
            ) { _ in
                EmptyView()
            } content: { _, _ in
                SettingsSheet {
                    withAnimation(reduceMotion ? .none : .snappy(duration: 0.25)) {
                        settingsPresentation.close()
                    }
                }
            } background: { _, _ in
                PanelMaterialFill()
            }
            .zIndex(40)
        }
        .animation(reduceMotion ? .none : .snappy(duration: 0.24), value: search.isOpen)
        .animation(reduceMotion ? .none : .snappy(duration: 0.28), value: settingsPresentation.cardTarget)
        .sensoryFeedback(.selection, trigger: tab)
        .sensoryFeedback(.impact(flexibility: .soft, intensity: 0.55), trigger: search.isOpen) { _, isOpen in isOpen }
        // Hardware keyboard ⌘K / ⌘F toggles Search (`Search-redesign.dc.html`).
        .background {
            Group {
                Button("") { toggleSearch() }.keyboardShortcut("k", modifiers: .command)
                Button("") { toggleSearch() }.keyboardShortcut("f", modifiers: .command)
            }
            .opacity(0)
            .allowsHitTesting(false)
            .accessibilityHidden(true)
        }
        .sheet(item: $settingsPresentation.sheetTarget, onDismiss: {
            settingsPresentation.onSheetDismissed()
        }) { _ in
            SettingsSheet()
        }
        // Settings belongs to the signed-in member: it closes with the session.
        // Preserve Settings cleanly when rotating Tall <-> Wide; hand off cleanly
        // to `ClosedBottomCard` when folding into Closed Duo.
        .onAppear { settingsPresentation.syncLayout(pose: pose, wide: false) }
        .onChange(of: model.phase) { _, phase in
            search.syncAuthScope(signedIn: phase == .signedIn)
            search.close()
            if phase != .signedIn {
                settingsPresentation.close()
                if tab == .you {
                    tab = .home
                }
            }
        }
        .onChange(of: pose) { _, nextPose in
            withAnimation(reduceMotion ? .none : .snappy(duration: 0.25)) {
                settingsPresentation.syncLayout(pose: nextPose, wide: false)
            }
        }
        .onDisappear { settingsPresentation.cancelTasks() }
        .onChange(of: homePath.count) { _, depth in
            search.handleStackChange(tab: .home, depth: depth, model: model)
        }
        .onChange(of: discoverPath.count) { _, depth in
            search.handleStackChange(tab: .discover, depth: depth, model: model)
        }
        .onChange(of: youPath.count) { _, depth in
            search.handleStackChange(tab: .you, depth: depth, model: model)
        }
        .alert(Text(model.signInError?.message ?? .signInUnavailable), isPresented: showsSignInError) {}
        .alert(Text(.accountDeletedTitle), isPresented: showsNotice) {} message: {
            Text(.accountDeletedBody)
        }
    }

    /// Selecting `.search` toggles the Search overlay while keeping the active
    /// tab untouched; switching to another tab drops Search.
    private var tabSelection: Binding<AppTab> {
        Binding {
            tab
        } set: { next in
            if next == .search {
                toggleSearch()
            } else {
                if next != tab {
                    search.dropForTabSwitch()
                }
                tab = next
            }
        }
    }

    private func openYou(_ section: YouSection) {
        youSection = section
        search.dropForTabSwitch()
        tab = .you
    }

    private func toggleSearch() {
        withAnimation(reduceMotion ? .none : .snappy(duration: 0.24)) {
            search.toggle()
        }
    }

    private func updateTabInsets(_ insets: EdgeInsets) {
        tabLeadingInset = insets.leading
        if pose == .closed && insets.trailing == 0 && tabTrailingInset > 0 {
            return
        }
        tabTrailingInset = insets.trailing
    }

    private func openFromSearch(id: Int, title: String, poster: String, year: String) {
        let route = SeriesRoute(id: id, source: "search", zoom: false)
        switch tab {
        case .home, .search:
            let prior = homePath.count
            search.recordOpened(id: id, title: title, poster: poster, year: year, from: .home, priorDepth: prior)
            homePath.append(route)
        case .discover:
            let prior = discoverPath.count
            search.recordOpened(id: id, title: title, poster: poster, year: year, from: .discover, priorDepth: prior)
            discoverPath.append(route)
        case .you:
            let prior = youPath.count
            search.recordOpened(id: id, title: title, poster: poster, year: year, from: .you, priorDepth: prior)
            youPath.append(route)
        }
    }

    private var bold: Bool { legibility == .bold }

    private var showsSignInError: Binding<Bool> {
        Binding { model.signInError != nil } set: { if !$0 { model.dismissSignInError() } }
    }

    /// Held until Settings has closed: one overlay at a time.
    private var showsNotice: Binding<Bool> {
        Binding { model.notice != nil && settingsPresentation.activeTarget == nil } set: { if !$0 { model.dismissNotice() } }
    }
}

#if DEBUG
#Preview {
    ShellView()
        .environment(DemoServices.model(.signedOut))
}
#endif
