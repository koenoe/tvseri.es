import SwiftUI

/// A card's or inspector's header: its title centred (open wide the series
/// under it), the leading 44 pt Close, and a hairline under it on glass.
struct OverlayHeader: View {
    let title: String
    var subtitle: String?
    /// The Remote's white card: dark type, the light Close, no hairline.
    var lightSurface = false
    let onClose: () -> Void

    var body: some View {
        VStack(spacing: 0) {
            ZStack {
                VStack(spacing: Spacing.s2) {
                    Text(title)
                        .kitFont(.body, weight: .semibold)
                        .foregroundStyle(lightSurface ? Color.rkText : .white)
                        .lineLimit(1)
                    if let subtitle, !subtitle.isEmpty {
                        Text(subtitle)
                            .kitFont(.meta)
                            .foregroundStyle(.secondary)
                            .lineLimit(1)
                    }
                }
                .padding(.horizontal, 68)

                HStack {
                    CloseCircleButton(surface: lightSurface ? .lightCard : .glass, action: onClose)
                    Spacer(minLength: 0)
                }
                .padding(.leading, Spacing.s16)
            }
            .frame(height: lightSurface ? 56 : 60)

            if !lightSurface {
                Rectangle()
                    .fill(.white.opacity(0.08))
                    .frame(height: 0.5)
            }
        }
    }
}
