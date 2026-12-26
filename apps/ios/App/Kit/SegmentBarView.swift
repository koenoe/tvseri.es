import SwiftUI

/// Segmented season progress bar (individual capsule ticks up to 30 episodes,
/// smooth ratio bar above 30), shared by Home's In Progress rows, Profile's
/// Almost Done lane and Notifications' next series to finish.
struct SegmentBarView: View {
    let done: Int
    let total: Int
    var height: CGFloat = 6
    var gap: CGFloat = 4
    /// The most episodes it has room to draw one by one
    var most = 30
    /// What isn't watched yet: a picture under it needs more than the ground
    var track = 0.14

    var body: some View {
        if total > 0 && total <= most {
            HStack(spacing: gap) {
                ForEach(0..<total, id: \.self) { index in
                    Capsule()
                        .fill(index < done ? Color.white : Color.white.opacity(track))
                        .frame(height: height)
                }
            }
        } else {
            let ratio = total > 0 ? min(1, Double(done) / Double(total)) : 0
            GeometryReader { proxy in
                ZStack(alignment: .leading) {
                    Capsule().fill(.white.opacity(track))
                    Capsule()
                        .fill(.white)
                        .frame(width: proxy.size.width * ratio)
                }
            }
            .frame(height: height)
        }
    }
}
