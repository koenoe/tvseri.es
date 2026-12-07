import Core
import SwiftUI

/// The app, signed in or out: Home · Discover · You, each tab its own
/// navigation stack, plus the detached Search circle (`Tab(role: .search)`)
/// that opens the Search overlay in place without switching tabs
/// (`Search-redesign.dc.html`). Settings and the session's messages hang here,
/// above the tabs, so a tab switch never drops one.
struct ShellView: View {
    @Environment(AppModel.self) private var model
    @Environment(\.pose) private var pose
    @Environment(\.legibilityWeight) private var legibility
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var tab = AppTab.home
    @State private var sheet: ShellSheet?
    @State private var search = SearchState()
    @State private var homePath = NavigationPath()
    @State private var discoverPath = NavigationPath()
    @State private var youPath = NavigationPath()
    @State private var tabTrailingInset: CGFloat = 0

    var body: some View {
        ZStack {
            TabView(selection: tabSelection) {
                Tab(value: AppTab.home) {
                    HomeRoot(path: $homePath)
                        .onGeometryChange(for: CGFloat.self) { $0.safeAreaInsets.trailing } action: { tabTrailingInset = $0 }
                } label: {
                    Label(tab: .tabHome, glyph: .home22, bold: bold)
                }
                Tab(value: AppTab.discover) {
                    DiscoverRoot(path: $discoverPath)
                        .onGeometryChange(for: CGFloat.self) { $0.safeAreaInsets.trailing } action: { tabTrailingInset = $0 }
                } label: {
                    Label(tab: .tabDiscover, glyph: .compass22, bold: bold)
                }
                Tab(value: AppTab.you) {
                    YouRoot(sheet: $sheet, path: $youPath)
                        .onGeometryChange(for: CGFloat.self) { $0.safeAreaInsets.trailing } action: { tabTrailingInset = $0 }
                } label: {
                    Label(tab: .tabYou, glyph: .userRound22, bold: bold)
                }
                Tab(value: AppTab.search, role: .search) {
                    Color.clear
                } label: {
                    Label(String(localized: .tabSearch), systemImage: "magnifyingglass")
                }
            }
            .tabBarMinimizeBehavior(.onScrollDown)
            .environment(\.searchOverlayOpen, search.isOpen)

            if search.isOpen {
                SearchOverlay(search: search, trailingBarInset: tabTrailingInset) { id, title, poster, year in
                    openFromSearch(id: id, title: title, poster: poster, year: year)
                }
                .transition(.opacity)
                .zIndex(50)
            }

            if pose == .closed {
                ClosedBottomCard(
                    item: sheet,
                    sizing: { _ in .large },
                    trailingBarInset: tabTrailingInset,
                    onClose: {
                        withAnimation(reduceMotion ? .none : .snappy(duration: 0.25)) {
                            sheet = nil
                        }
                    }
                ) { _ in
                    EmptyView()
                } content: { _, _ in
                    SettingsSheet {
                        withAnimation(reduceMotion ? .none : .snappy(duration: 0.25)) {
                            sheet = nil
                        }
                    }
                } background: { _, _ in
                    PanelMaterialFill()
                }
                .zIndex(40)
            }
        }
        .animation(reduceMotion ? .none : .snappy(duration: 0.24), value: search.isOpen)
        .animation(reduceMotion ? .none : .snappy(duration: 0.28), value: sheet)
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
        .sheet(item: nativeSheetBinding) { _ in
            SettingsSheet()
        }
        // Settings belongs to the signed-in member: it closes with the session,
        // and steps aside cleanly on pose changes that switch presentation host.
        .onChange(of: model.phase) { _, phase in
            if phase != .signedIn { sheet = nil }
        }
        .onChange(of: pose) { _, _ in
            if sheet != nil { sheet = nil }
        }
        .onChange(of: homePath.count) { _, depth in
            search.handleStackChange(tab: .home, depth: depth)
        }
        .onChange(of: discoverPath.count) { _, depth in
            search.handleStackChange(tab: .discover, depth: depth)
        }
        .onChange(of: youPath.count) { _, depth in
            search.handleStackChange(tab: .you, depth: depth)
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

    private func toggleSearch() {
        withAnimation(reduceMotion ? .none : .snappy(duration: 0.24)) {
            search.toggle()
        }
    }

    private func openFromSearch(id: Int, title: String, poster: String, year: String) {
        let route = SeriesRoute(id: id, source: "search")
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

    /// Native `.sheet` only when not Closed Duo (Closed Duo hosts Settings in
    /// `ClosedBottomCard` so it stays clear of the right vertical tab bar).
    private var nativeSheetBinding: Binding<ShellSheet?> {
        Binding {
            pose == .closed ? nil : sheet
        } set: { next in
            if pose != .closed { sheet = next }
        }
    }

    private var showsSignInError: Binding<Bool> {
        Binding { model.signInError != nil } set: { if !$0 { model.dismissSignInError() } }
    }

    /// Held until Settings has closed: one overlay at a time.
    private var showsNotice: Binding<Bool> {
        Binding { model.notice != nil && sheet == nil } set: { if !$0 { model.dismissNotice() } }
    }
}

#if DEBUG
#Preview {
    ShellView()
        .environment(DemoServices.model(.signedOut))
}
#endif
