import Core
import SwiftUI

/// The app, signed in or out: Home · Discover · You, and Search as the search
/// tab, each tab its own navigation stack. The system places the tab bar:
/// the vertical bar closed and open wide, a floating capsule held tall, with
/// Search as its own circle at the trailing end. Settings and the session's
/// messages hang here, above the tabs, so a tab switch never drops one.
struct ShellView: View {
    @Environment(AppModel.self) private var model
    @Environment(\.legibilityWeight) private var legibility
    @State private var tab = AppTab.home
    @State private var sheet: ShellSheet?
    @State private var query = ""
    #if DEBUG
    @Environment(\.launchOptions) private var launchOptions
    #endif

    var body: some View {
        TabView(selection: $tab) {
            Tab(value: AppTab.home) {
                HomeRoot()
            } label: {
                Label(.tabHome, glyph: .home22, bold: bold)
            }
            Tab(value: AppTab.discover) {
                DiscoverRoot()
            } label: {
                Label(.tabDiscover, glyph: .compass22, bold: bold)
            }
            Tab(value: AppTab.you) {
                YouRoot(sheet: $sheet)
            } label: {
                Label(.tabYou, glyph: .userRound22, bold: bold)
            }
            Tab(value: AppTab.search, role: .search) {
                SearchRoot(query: $query)
            } label: {
                Label(.search, glyph: .search22, bold: bold)
            }
        }
        .tabBarMinimizeBehavior(.onScrollDown)
        // Selecting the search tab activates its field.
        .tabViewSearchActivation(.searchTabSelection)
        #if DEBUG
        // Debug's start (`LaunchOptions`): Search with a query, for screenshots.
        .task(id: launchOptions) {
            if let search = launchOptions.searchQuery {
                tab = .search
                query = search
            }
        }
        #endif
        .sheet(item: $sheet) { _ in
            SettingsSheet()
        }
        // Settings belongs to the signed-in member: it closes with the session.
        .onChange(of: model.phase) { _, phase in
            if phase != .signedIn { sheet = nil }
        }
        .alert(Text(model.signInError?.message ?? .signInUnavailable), isPresented: showsSignInError) {}
        .alert(Text(.accountDeletedTitle), isPresented: showsNotice) {} message: {
            Text(.accountDeletedBody)
        }
    }

    private var bold: Bool { legibility == .bold }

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
