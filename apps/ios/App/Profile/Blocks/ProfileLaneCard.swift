import SwiftUI

/// Web `PROFILE_LANE` (`blocks/Lane.tsx` + `laneLooks.ts`): borderless `r16`
/// `bg-black/22` panel with `18 pt` padding and a compact status header (`Dot`,
/// `title3`, optional count pill, optional trailing link/action). `OutNow`
/// swaps to the cyan-tinted frosted panel surface.
struct ProfileLaneCard<HeaderTrailing: View, Content: View>: View {
    enum SurfaceStyle {
        case standard
        case outNow(empty: Bool)
    }

    let title: String
    let dotColor: Color
    var hollow = false
    var glow = false
    var count: Int? = nil
    var style: SurfaceStyle = .standard
    @ViewBuilder let headerTrailing: () -> HeaderTrailing
    @ViewBuilder let content: () -> Content

    @Environment(\.redactionReasons) private var redactionReasons

    init(
        title: String,
        dotColor: Color,
        hollow: Bool = false,
        glow: Bool = false,
        count: Int? = nil,
        style: SurfaceStyle = .standard,
        @ViewBuilder headerTrailing: @escaping () -> HeaderTrailing,
        @ViewBuilder content: @escaping () -> Content
    ) {
        self.title = title
        self.dotColor = dotColor
        self.hollow = hollow
        self.glow = glow
        self.count = count
        self.style = style
        self.headerTrailing = headerTrailing
        self.content = content
    }

    var body: some View {
        let shape = RoundedRectangle(cornerRadius: 16)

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
        .background(backgroundFill, in: shape)
        .overlay {
            if let stroke = borderColor {
                shape.strokeBorder(stroke, lineWidth: 1)
                    .allowsHitTesting(false)
            }
        }
    }

    private var leadingTitle: some View {
        HStack(spacing: 10) {
            // A ghost lane is the plain lane (the web's `LaneGhost`): no glow.
            ProfileDot(color: dotColor, hollow: hollow, glow: glow && !isPlaceholder)
            Text(title)
                .kitFont(.title3)
                .foregroundStyle(.white)
                .lineLimit(1)
                .accessibilityAddTraits(.isHeader)
            if let count, count > 0 {
                BadgePill(text: count.formatted(), variant: .count)
            }
        }
    }

    private var isPlaceholder: Bool {
        redactionReasons.isGhost
    }

    /// While the lane is a ghost its surface is the standard one: the Out
    /// now tint would say there's something new before the answer does.
    private var shownStyle: SurfaceStyle {
        isPlaceholder ? .standard : style
    }

    private var backgroundFill: Color {
        switch shownStyle {
        case .standard:
            .black.opacity(0.22)
        case let .outNow(empty):
            .cyan.opacity(empty ? 0.025 : 0.05)
        }
    }

    private var borderColor: Color? {
        switch shownStyle {
        case .standard:
            nil
        case let .outNow(empty):
            .cyan.opacity(empty ? 0.08 : 0.14)
        }
    }
}

extension ProfileLaneCard where HeaderTrailing == EmptyView {
    init(
        title: String,
        dotColor: Color,
        hollow: Bool = false,
        glow: Bool = false,
        count: Int? = nil,
        style: SurfaceStyle = .standard,
        @ViewBuilder content: @escaping () -> Content
    ) {
        self.init(
            title: title,
            dotColor: dotColor,
            hollow: hollow,
            glow: glow,
            count: count,
            style: style,
            headerTrailing: { EmptyView() },
            content: content
        )
    }
}
