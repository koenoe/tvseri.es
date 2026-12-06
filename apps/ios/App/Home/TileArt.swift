import SwiftUI

/// A Home backdrop with its title art at the foot (the web's `TitleArt`,
/// tile variant): the picture cropped to fill, a fade from the foot, and the
/// logo bottom-left, fitted in its box; without a logo, the title written in
/// its place, two lines at most. New this week's lead (size L) and the
/// Premieres ticket draw it; their boards set the fade, box and insets.
struct TileArt: View {
    enum Style {
        /// New this week's lead: a 56 tall box, up to 300 or 60% of the
        /// tile wide, 16 from the foot and the side; written in title2.
        case lead(width: CGFloat)
        /// A Premieres ticket: a 160 × 44 box, 16 from the side, 12 from the
        /// foot; written in title3.
        case ticket
    }

    let backdrop: String
    let logo: String
    let title: String
    let style: Style

    var body: some View {
        Picture(backdrop, .backdrop)
            .overlay {
                LinearGradient(stops: fade, startPoint: .bottom, endPoint: .top)
            }
            .overlay(alignment: .bottomLeading) {
                titleArt
                    .padding(.leading, Spacing.s16)
                    .padding(.bottom, footInset)
            }
            .clipped()
    }

    @ViewBuilder private var titleArt: some View {
        if logo.isEmpty {
            Text(verbatim: title)
                .kitFont(writtenFont)
                .foregroundStyle(.white)
                .lineLimit(2)
                .multilineTextAlignment(.leading)
                .shadow(color: .black.opacity(0.45), radius: 6, y: 2)
                .padding(.trailing, Spacing.s16)
        } else {
            Picture(logo, .logo)
                .frame(width: logoBox.width, height: logoBox.height)
                .shadow(color: .black.opacity(0.45), radius: 6, y: 2)
                .accessibilityHidden(true)
        }
    }

    /// The boards' shades: `linear-gradient(0deg, rgb(0 0 0 / 0.55), …0 45%)`
    /// on the lead, `0.6 … 55%` on the ticket.
    private var fade: [Gradient.Stop] {
        switch style {
        case .lead: [.init(color: .black.opacity(0.55), location: 0), .init(color: .black.opacity(0), location: 0.45)]
        case .ticket: [.init(color: .black.opacity(0.6), location: 0), .init(color: .black.opacity(0), location: 0.55)]
        }
    }

    private var logoBox: CGSize {
        switch style {
        case let .lead(width): CGSize(width: min(300, width * 0.6), height: 56)
        case .ticket: CGSize(width: 160, height: 44)
        }
    }

    private var footInset: CGFloat {
        switch style {
        case .lead: Spacing.s16
        case .ticket: Spacing.s12
        }
    }

    private var writtenFont: KitFont {
        switch style {
        case .lead: .title2
        case .ticket: .title3
        }
    }
}
