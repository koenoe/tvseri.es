import Core
import SwiftUI

/// Signed in, until the profile is built: the member's name and one line.
struct YouScreen: View {
    @Environment(AppModel.self) private var model

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: Spacing.s16) {
                Text(model.me.map { .accountHandle($0.username) } ?? .tabYou)
                    .kitFont(.display)
                    .foregroundStyle(.white)
                    .accessibilityAddTraits(.isHeader)
                Text(.youProfileLater)
                    .kitFont(.body)
                    .foregroundStyle(.white.opacity(0.8))
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            .padding(.horizontal, Spacing.page)
            .padding(.top, Spacing.s24)
        }
        .background(Color(.ground))
    }
}
