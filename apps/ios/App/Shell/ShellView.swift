import Core
import SwiftUI

/// The app, signed in or out: three tabs, each a navigation stack whose root
/// carries the Search and Account circles. The system places the tab bar:
/// the vertical bar closed and open wide, a floating capsule held tall. The
/// sheets and the session's messages hang here, above the tabs, so a tab
/// switch never drops one.
struct ShellView: View {
    @Environment(AppModel.self) private var model
    @Environment(\.legibilityWeight) private var legibility
    @State private var tab = AppTab.home
    @State private var sheet: ShellSheet?
    @Namespace private var transitions

    var body: some View {
        TabView(selection: $tab) {
            Tab(value: AppTab.home) {
                TabRoot(title: .tabHome, sheet: $sheet, transitions: transitions)
            } label: {
                Label(.tabHome, glyph: .home22, bold: bold)
            }
            Tab(value: AppTab.calendar) {
                TabRoot(title: .tabCalendar, invitation: .calendarInvitation, sheet: $sheet, transitions: transitions)
            } label: {
                Label(.tabCalendar, glyph: .calendar22, bold: bold)
            }
            Tab(value: AppTab.library) {
                TabRoot(title: .tabLibrary, invitation: .libraryInvitation, sheet: $sheet, transitions: transitions)
            } label: {
                Label(.tabLibrary, glyph: .library22, bold: bold)
            }
        }
        .tabBarMinimizeBehavior(.onScrollDown)
        .sheet(item: $sheet) { sheet in
            switch sheet {
            case .search:
                SearchSheet()
                    .navigationTransition(.zoom(sourceID: ShellSheet.search, in: transitions))
            case .settings:
                SettingsSheet()
            }
        }
        // Settings belongs to the signed-in member: it closes with the session.
        .onChange(of: model.phase) { _, phase in
            if phase != .signedIn, sheet == .settings { sheet = nil }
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
