import Core
import SwiftUI

/// A streaming service's logo at one of the board's sizes (`svc s24`,
/// `s36`, `s56`): the provider's own square, rounded to its size, or its
/// first letter on white/8 when the logo can't be drawn, and a ghost of
/// its square while it loads, never a hole. A brand the web draws inline
/// (Plex) is its generated mark on its tile's ground instead, as the web's
/// `AppTile`: the mark 28 of 48 pt.
struct ServiceLogo: View {
    let logo: String
    let name: String
    private var mark: BrandMark?
    let size: CGFloat
    /// The board's corner for the size unless a place sets its own (Finish
    /// setting up's stage keeps its tiles' 13 and 12).
    var cornerRadius: CGFloat?
    /// A service the app can't connect: greyed and dimmed, as the web's
    /// muted `AppTile`
    private var isMuted = false

    init(service: StreamingService, size: CGFloat, cornerRadius: CGFloat? = nil) {
        self.init(logo: service.logo, name: service.name, size: size, cornerRadius: cornerRadius)
    }

    /// A service the server names by its logo alone (Connected apps' cards).
    init(logo: String, name: String, size: CGFloat, cornerRadius: CGFloat? = nil) {
        self.logo = logo
        self.name = name
        self.size = size
        self.cornerRadius = cornerRadius
    }

    /// A brand with no logo in the answer, drawn from the web's own mark
    init(mark: BrandMark, size: CGFloat, cornerRadius: CGFloat? = nil) {
        self.init(logo: "", name: "", size: size, cornerRadius: cornerRadius)
        self.mark = mark
    }

    var body: some View {
        if let mark {
            Image(mark.image)
                .resizable()
                .scaledToFit()
                .frame(width: size * 28 / 48, height: size * 28 / 48)
                .frame(width: size, height: size)
                .background(Color(hex: mark.ground, fallback: .black))
                .clipShape(.rect(cornerRadius: cornerRadius ?? Self.radius(size)))
                .grayscale(isMuted ? 1 : 0)
                .opacity(isMuted ? 0.5 : 1)
                .accessibilityHidden(true)
        } else {
            remote
        }
    }

    private var remote: some View {
        LogoMark(url: logo) {
            Text(verbatim: String(name.prefix(1)))
                .kitFont(.caption, weight: .semibold, size: size * 0.36, lineHeight: size * 0.36)
                .foregroundStyle(.white.opacity(0.8))
                .frame(maxWidth: .infinity, maxHeight: .infinity)
                .background(.white.opacity(0.08))
        }
        .frame(width: size, height: size)
        .background { Ghost(shape: Rectangle()) }
        .clipShape(.rect(cornerRadius: cornerRadius ?? Self.radius(size)))
        .grayscale(isMuted ? 1 : 0)
        .opacity(isMuted ? 0.5 : 1)
        .accessibilityHidden(true)
    }

    func muted(_ muted: Bool) -> Self {
        var copy = self
        copy.isMuted = muted
        return copy
    }

    /// The board's corners: 6 at 24, 9 at 36, 14 at 56.
    private static func radius(_ size: CGFloat) -> CGFloat {
        switch size {
        case ..<30: 6
        case ..<48: 9
        default: 14
        }
    }
}
