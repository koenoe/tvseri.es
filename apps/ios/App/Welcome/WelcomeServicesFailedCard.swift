import Core
import SwiftUI

/// The services that failed: keeps the Popular card shell with `×`, the error
/// line + Try again button, and two rows of ghost service tiles.
struct WelcomeServicesFailedCard: View {
    let welcome: Welcome
    let settingsData: SettingsData

    @Environment(AppModel.self) private var model
    @Environment(\.pose) private var pose
    @State private var retrying = false

    var body: some View {
        VStack(alignment: .leading, spacing: pose == .closed ? Spacing.s20 : Spacing.s24) {
            Text(verbatim: welcome.region.popular)
                .kitFont(pose == .closed ? .tileTitle : .body, weight: .semibold)
                .foregroundStyle(.white)

            HStack(spacing: Spacing.s12) {
                GlyphIcon(glyph: .close16, size: 16)
                    .foregroundStyle(.white.opacity(0.75))
                    .accessibilityHidden(true)
                Text(verbatim: welcome.region.failed)
                    .kitFont(.bodySm)
                    .foregroundStyle(.white.opacity(0.8))
                    .fixedSize(horizontal: false, vertical: true)
                Spacer(minLength: Spacing.s8)
                Button {
                    retrying = true
                    Task {
                        await settingsData.loadServices(model)
                        retrying = false
                    }
                } label: {
                    Text(.tryAgain)
                }
                .buttonStyle(.borderedCapsule(.sm, leadingIcon: false))
                .disabled(retrying)
            }
            .padding(.horizontal, Spacing.s16)
            .padding(.vertical, Spacing.s12)
            .background(.white.opacity(0.04), in: RoundedRectangle(cornerRadius: 14))

            WelcomeServiceGhostGrid(rows: 2)
        }
        .padding(WelcomeLayout.cardPadding(for: pose))
        .settingsCard()
    }
}
