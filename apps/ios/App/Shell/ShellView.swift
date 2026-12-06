import Core
import SwiftUI

/// The signed-in app: three tabs, each a navigation stack whose root carries
/// the Search and Account circles. The system places the tab bar: the
/// vertical bar closed and open wide, a floating capsule held tall. The
/// sheets hang here, above the tabs, so a tab switch never drops one.
struct ShellView: View {
    @State private var tab = AppTab.home
    @State private var sheet: ShellSheet?
    @Namespace private var transitions

    var body: some View {
        TabView(selection: $tab) {
            Tab(value: AppTab.home) {
                TabRoot(title: .tabHome, sheet: $sheet, transitions: transitions)
            } label: {
                Label(.tabHome, systemImage: "house")
            }
            Tab(value: AppTab.calendar) {
                TabRoot(title: .tabCalendar, sheet: $sheet, transitions: transitions)
            } label: {
                Label(.tabCalendar, systemImage: "calendar")
            }
            Tab(value: AppTab.library) {
                TabRoot(title: .tabLibrary, sheet: $sheet, transitions: transitions)
            } label: {
                Label(.tabLibrary, systemImage: "books.vertical")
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
    }
}

#if DEBUG
#Preview {
    ShellView()
        .environment(DemoServices.model(.signedIn))
}
#endif
