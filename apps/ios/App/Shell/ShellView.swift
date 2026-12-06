import Core
import SwiftUI

/// The app, signed in or out: Home · Discover · You, each tab its own
/// navigation stack. The system places the tab bar: the vertical bar closed
/// and open wide, a floating capsule held tall. Settings and the session's
/// messages hang here, above the tabs, so a tab switch never drops one.
struct ShellView: View {
    @Environment(AppModel.self) private var model
    @Environment(\.legibilityWeight) private var legibility
    @State private var tab = AppTab.home
    @State private var sheet: ShellSheet?

    var body: some View {
        TabView(selection: $tab) {
            Tab(value: AppTab.home) {
                HomeRoot()
            } label: {
                Label(tab: .tabHome, glyph: .home22, bold: bold)
            }
            Tab(value: AppTab.discover) {
                DiscoverRoot()
            } label: {
                Label(tab: .tabDiscover, glyph: .compass22, bold: bold)
            }
            Tab(value: AppTab.you) {
                YouRoot(sheet: $sheet)
            } label: {
                Label(tab: .tabYou, glyph: .userRound22, bold: bold)
            }
        }
        .tabBarMinimizeBehavior(.onScrollDown)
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
