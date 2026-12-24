import Core
import SwiftUI

/// Web `PROFILE_LANE` (`blocks/Lane.tsx` + `laneLooks.ts`): borderless `r16`
/// `bg-black/22` panel with `18 pt` padding and a compact status header (`Dot`,
/// `title3`, optional count pill, optional trailing link/action).
struct ProfileLaneCard<HeaderTrailing: View, Content: View>: View {
    let title: String
    let dotColor: Color
    var hollow = false
    var count: Int? = nil
    /// Out now's cyan panel and its glowing dot, fainter once it's `hollow`.
    var isOutNow = false
    @ViewBuilder let headerTrailing: () -> HeaderTrailing
    @ViewBuilder let content: () -> Content

    @Environment(\.redactionReasons) private var redactionReasons

    var body: some View {
        let shape = RoundedRectangle(cornerRadius: 16)
        let fill: Color = isTinted ? .cyan.opacity(hollow ? 0.025 : 0.05) : .black.opacity(0.22)

        VStack(alignment: .leading, spacing: 10) {
            ViewThatFits(in: .horizontal) {
                HStack(spacing: 10) {
                    leadingTitle.ghostKeepsItsSize()
                    Spacer(minLength: Spacing.s8)
                    headerTrailing().ghostKeepsItsSize()
                }

                VStack(alignment: .leading, spacing: Spacing.s4) {
                    leadingTitle.ghostKeepsItsSize()
                    HStack {
                        Spacer(minLength: 0)
                        headerTrailing().ghostKeepsItsSize()
                    }
                }
            }
            .padding(.horizontal, Spacing.s2)
            .padding(.top, Spacing.s2)
            .padding(.bottom, Spacing.s6)

            content()
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(18)
        .background(fill, in: shape)
        .overlay {
            if isTinted {
                shape.strokeBorder(.cyan.opacity(hollow ? 0.08 : 0.14), lineWidth: 1)
                    .allowsHitTesting(false)
            }
        }
    }

    private var leadingTitle: some View {
        HStack(spacing: 10) {
            ProfileDot(color: dotColor, hollow: hollow, glow: isTinted && !hollow)
            Text(title)
                .kitFont(.title3)
                .foregroundStyle(.white)
                .lineLimit(1)
                .accessibilityAddTraits(.isHeader)
            if let count, count > 0 {
                BadgePill(text: count.grouped, variant: .count)
            }
        }
    }

    /// A ghost is the plain lane (the web's `LaneGhost`): the tint would say
    /// there's something new before the answer does.
    private var isTinted: Bool { isOutNow && !redactionReasons.isGhost }
}

extension ProfileLaneCard where HeaderTrailing == EmptyView {
    init(
        title: String,
        dotColor: Color,
        hollow: Bool = false,
        count: Int? = nil,
        isOutNow: Bool = false,
        @ViewBuilder content: @escaping () -> Content
    ) {
        self.init(
            title: title,
            dotColor: dotColor,
            hollow: hollow,
            count: count,
            isOutNow: isOutNow,
            headerTrailing: { EmptyView() },
            content: content
        )
    }
}
