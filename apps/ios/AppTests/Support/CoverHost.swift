import SwiftUI
@testable import tvseries

/// A page with Connect's cover over it, presented as the app presents it
/// (`fullScreenCover`, animated), for a test that times the slide.
@MainActor @Observable
final class CoverHost {
    var web: ConnectionWebPage?
}

struct CoverHostView<Sheet: View>: View {
    let host: CoverHost
    @ViewBuilder let sheet: (ConnectionWebPage) -> Sheet

    var body: some View {
        Color.black
            .fullScreenCover(isPresented: presented) {
                if let web = host.web { sheet(web) }
            }
    }

    private var presented: Binding<Bool> {
        Binding { host.web != nil } set: { if !$0 { host.web = nil } }
    }
}
