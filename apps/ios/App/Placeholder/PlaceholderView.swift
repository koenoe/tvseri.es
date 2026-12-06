import SwiftUI

/// What the app shows until the shell lands (slice 1): the name on the dark
/// ground.
struct PlaceholderView: View {
    var body: some View {
        Text("tvseri.es")
            .font(.largeTitle.bold())
            .foregroundStyle(.white)
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .background(.black)
    }
}

#Preview {
    PlaceholderView()
}
