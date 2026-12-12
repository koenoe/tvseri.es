import SwiftUI

/// Segmented season progress bar (individual capsule ticks up to 30 episodes,
/// smooth ratio bar above 30), shared by Home's In Progress rows and Profile's
/// Almost Done lane.
struct SegmentBarView: View {
    let done: Int
    let total: Int
    var height: CGFloat = 6

    var body: some View {
        if total > 0 && total <= 30 {
            HStack(spacing: 4) {
                ForEach(0..<total, id: \.self) { index in
                    Capsule()
                        .fill(index < done ? Color.white : Color.white.opacity(0.14))
                        .frame(height: height)
                }
            }
        } else {
            let ratio = total > 0 ? min(1, Double(done) / Double(total)) : 0
            GeometryReader { proxy in
                ZStack(alignment: .leading) {
                    Capsule().fill(.white.opacity(0.14))
                    Capsule()
                        .fill(.white)
                        .frame(width: proxy.size.width * ratio)
                }
            }
            .frame(height: height)
        }
    }
}
