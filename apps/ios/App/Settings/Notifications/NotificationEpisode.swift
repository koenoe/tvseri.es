import Artwork
import SwiftUI

/// New episodes: the still of the next one with its code, rimmed cyan as
/// what's next everywhere. Nothing ahead: a series' wide picture, set back,
/// with no code.
struct NotificationEpisode: View {
    static let size = CGSize(width: NotificationPicture.box.width, height: 63)

    let image: String
    /// Nil with nothing ahead
    let code: String?

    var body: some View {
        let shape = RoundedRectangle(cornerRadius: 8)
        // `.hero` has no corners of its own, 12 being too round this small
        Picture(image, .hero, slot: .still)
            .frame(width: Self.size.width, height: Self.size.height)
            .background(.white.opacity(0.05))
            .clipShape(shape)
            .overlay {
                shape.strokeBorder(code == nil ? Color.white.opacity(0.1) : Color.cyan.opacity(0.42), lineWidth: 1)
            }
            // At the foot: a still's faces are in its upper half
            .overlay(alignment: .bottomLeading) {
                if let code {
                    Text(verbatim: code)
                        .kitFont(.caption, weight: .semibold, size: 11)
                        .monospacedDigit()
                        .fixedSize()
                        .frame(height: 20)
                        .episodeCodeChip()
                        .padding(6)
                }
            }
            .compositingGroup()
            .shadow(color: .black.opacity(0.6), radius: 8, y: 5)
            .opacity(code == nil ? NotificationPicture.standIn : 1)
    }
}
