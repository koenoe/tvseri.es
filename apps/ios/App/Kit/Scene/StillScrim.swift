import SwiftUI

/// The shade over a full-bleed still, so its words read: black at the top,
/// and the still's `ground` at the leading side (open wide) and at the foot.
struct StillScrim: View {
    let ground: Color
    /// How far down the top's black runs
    var topEnd: CGFloat = 0.2
    /// Mounted in every pose, shown or not, so a fold fades it
    let showsLeading: Bool
    /// From the foot up
    let foot: [Gradient.Stop]

    var body: some View {
        ZStack {
            LinearGradient(
                stops: [
                    .init(color: .black.opacity(0.5), location: 0),
                    .init(color: .black.opacity(0), location: topEnd),
                ],
                startPoint: .top,
                endPoint: .bottom
            )
            LinearGradient(
                stops: [
                    .init(color: ground.opacity(0.95), location: 0),
                    .init(color: ground.opacity(0.86), location: 0.32),
                    .init(color: ground.opacity(0), location: 0.64),
                ],
                startPoint: .leading,
                endPoint: .trailing
            )
            .opacity(showsLeading ? 1 : 0)
            LinearGradient(stops: foot, startPoint: .bottom, endPoint: .top)
        }
    }
}
