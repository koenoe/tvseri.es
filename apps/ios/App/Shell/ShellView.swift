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
                // Stand-in until the web's icon set has a compass for the
                // generator to write (apps/web/design/icons).
                Label(.tabDiscover, systemImage: "safari")
            }
            Tab(value: AppTab.you) {
                YouRoot(sheet: $sheet)
            } label: {
                Label(.tabYou, glyph: .userRound22, bold: bold)
            }
            Tab(value: AppTab.search, role: .search) {
                SearchRoot(query: query)
            } label: {
                Label(.search, glyph: .search22, bold: bold)
            }
        }
        // On the TabView, so the search tab is its own circle that turns
        // into the field; where the vertical bar has no room for a field the
        // system puts it at the top of the Search screen.
        .searchable(text: $query, prompt: Text(.searchPrompt))
        .tabBarMinimizeBehavior(.onScrollDown)
        #if DEBUG
        // `-TVSSearch <query>` opens Search with a query, for device screenshots.
        .task {
            let arguments = ProcessInfo.processInfo.arguments
            if let index = arguments.firstIndex(of: "-TVSSearch"), arguments.indices.contains(index + 1) {
                tab = .search
                query = arguments[index + 1]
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
