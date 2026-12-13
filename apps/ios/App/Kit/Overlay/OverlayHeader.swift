import SwiftUI

/// A card's or inspector's header: its title centred (open wide the series
/// under it), the leading 44 pt Close, and a hairline under it on glass.
struct OverlayHeader<Trailing: View>: View {
    let title: String
    var subtitle: String?
    /// The Remote's white card: dark type, the light Close, no hairline.
    var lightSurface = false
    /// The web's `SideSheet` title (`text-title-2`) where the web opens one
    /// (a person's awards); `PanelSheet`'s 17/20 otherwise.
    var sideSheet = false
    /// VoiceOver starts on the title as the card opens (the sign-in card
    /// and the other ways: their header says what the card is for).
    var focusesTitle = false
    /// The sheet's own action opposite Close (a Filter's Reset): the system
    /// sheet's trailing toolbar item, drawn here where the closed card has
    /// no toolbar, as a small bordered capsule with a 44 pt target.
    let trailing: Trailing
    let onClose: () -> Void

    init(
        title: String,
        subtitle: String? = nil,
        lightSurface: Bool = false,
        sideSheet: Bool = false,
        focusesTitle: Bool = false,
        onClose: @escaping () -> Void,
        @ViewBuilder trailing: () -> Trailing
    ) {
        self.title = title
        self.subtitle = subtitle
        self.lightSurface = lightSurface
        self.sideSheet = sideSheet
        self.focusesTitle = focusesTitle
        self.onClose = onClose
        self.trailing = trailing()
    }

    @Environment(\.kitWide) private var kitWide
    @AccessibilityFocusState private var titleFocused: Bool

    var body: some View {
        VStack(spacing: 0) {
            ZStack {
                VStack(spacing: Spacing.s2) {
                    // The web's `PanelSheet` title: `font-semibold text-[17px]
                    // leading-6`, `md:text-[20px] md:leading-7`.
                    Text(title)
                        .modifier(OverlayTitleFont(sideSheet: sideSheet, wide: kitWide))
                        .foregroundStyle(lightSurface ? Color.rkText : .white)
                        .lineLimit(1)
                        .accessibilityAddTraits(.isHeader)
                        .accessibilityFocused($titleFocused)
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
                    trailing
                        .buttonStyle(.borderedCapsule(.sm, leadingIcon: false))
                        .frame(minHeight: 44)
                        .contentShape(.rect)
                }
                .padding(.horizontal, Spacing.s16)
            }
            .frame(height: lightSurface ? 56 : 60)
            .onAppear {
                if focusesTitle { titleFocused = true }
            }

            if !lightSurface {
                Rectangle()
                    .fill(.white.opacity(0.08))
                    .frame(height: 0.5)
            }
        }
    }
}

extension OverlayHeader where Trailing == EmptyView {
    /// A header with Close alone.
    init(
        title: String,
        subtitle: String? = nil,
        lightSurface: Bool = false,
        sideSheet: Bool = false,
        focusesTitle: Bool = false,
        onClose: @escaping () -> Void
    ) {
        self.init(title: title, subtitle: subtitle, lightSurface: lightSurface, sideSheet: sideSheet, focusesTitle: focusesTitle, onClose: onClose) {
            EmptyView()
        }
    }
}

/// `PanelSheet`'s title, or `SideSheet`'s `title-2`.
private struct OverlayTitleFont: ViewModifier {
    let sideSheet: Bool
    let wide: Bool

    func body(content: Content) -> some View {
        if sideSheet {
            content.kitFont(.title2)
        } else {
            content.kitFont(.body, weight: .semibold, size: wide ? 20 : 17, lineHeight: wide ? 28 : 24)
        }
    }
}
