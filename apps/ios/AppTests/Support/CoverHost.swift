import SwiftUI
@testable import tvseries

/// A page with Connect's cover over it, presented as the app presents it
/// (`fullScreenCover`, animated), for a test that times the slide.
@MainActor @Observable
final class CoverHost {
    var shown = false
}

struct CoverHostView<Sheet: View>: View {
    let host: CoverHost
    @ViewBuilder let sheet: () -> Sheet

    var body: some View {
        Color.black
            .fullScreenCover(isPresented: presented) { sheet() }
    }

    private var presented: Binding<Bool> {
        Binding { host.shown } set: { host.shown = $0 }
    }
}
