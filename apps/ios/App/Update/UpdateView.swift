import Core
import SwiftUI

/// The server no longer accepts this build (426): one screen, one way on.
/// It stands above the welcome screen and the app alike, since no request
/// this build makes will be answered.
struct UpdateView: View {
    @State private var turn = SceneDeck.next(.update, count: UpdateStill.allCases.count)

    var body: some View {
        UpdateScreen(still: UpdateStill.allCases[turn])
    }
}

#Preview {
    UpdateView()
}
