import Core
import SwiftUI

/// New followers: the last one's @name and how well you match, in the
/// capsule a username is picked in (`SetupUsernamePreview`), always one
/// line. None yet: the @ alone on a dashed edge, no bar lit.
struct NotificationMember: View {
    static let height: CGFloat = 38

    /// Nil while nobody follows them
    let username: String?
    let level: SeriesMe.TasteLevel?

    var body: some View {
        let edge = Capsule()
        HStack(spacing: Spacing.s6) {
            HStack(spacing: 0) {
                Text(verbatim: "@")
                    .foregroundStyle(.white.opacity(0.5))
                if let username {
                    Text(verbatim: username)
                        .foregroundStyle(.white)
                        .lineLimit(1)
                }
            }
            .kitFont(.bodySm, weight: .semibold, lineHeight: 20)
            .frame(maxWidth: .infinity, alignment: .leading)
            // No taste in common to show yet: the name gets the room
            if username == nil || level != nil {
                TasteLevelMeter(level: level, size: .chip)
            }
        }
        .padding(.horizontal, Spacing.s12)
        .frame(height: Self.height)
        .background(.white.opacity(username == nil ? 0 : 0.08), in: edge)
        .overlay {
            if username == nil {
                edge.strokeBorder(.white.opacity(0.22), style: StrokeStyle(lineWidth: 1, dash: [4, 4]))
            } else {
                edge.strokeBorder(.white.opacity(0.14), lineWidth: 1)
            }
        }
    }
}
