import SwiftUI

/// The watching and watched parts: the server's three posters fanned, the
/// first in front (`SetupFanCentre`), the next two tilted out behind it. Its
/// ghost is the same fan in blank cards.
struct SetupPosterFan: View {
    enum Mode { case watching, watched }

    let mode: Mode
    let posters: [String]
    /// The episode code on the watching poster (`AppSetup.Preview.code`).
    let code: String
    let isGhost: Bool

    static let sideSize = CGSize(width: 82, height: 123)
    static let centreSize = CGSize(width: 94, height: 141)
    static let corner: CGFloat = 10

    var body: some View {
        if isGhost {
            ZStack {
                ghostSide(-1)
                ghostSide(1)
                RoundedRectangle(cornerRadius: Self.corner)
                    .fill(.white.opacity(0.11))
                    .frame(width: Self.centreSize.width, height: Self.centreSize.height)
            }
        } else {
            ZStack {
                if posters.count > 1 {
                    side(posters[1], -1)
                }
                if posters.count > 2 {
                    side(posters[2], 1)
                }
                if let centre = posters.first {
                    SetupFanCentre(poster: centre, mode: mode, code: code)
                }
            }
        }
    }

    /// A poster behind the front one, tilted out to the side `sign` names
    /// (−1 leading, 1 trailing).
    private func side(_ poster: String, _ sign: CGFloat) -> some View {
        Picture(poster, .poster, radius: Self.corner, title: "")
            .frame(width: Self.sideSize.width, height: Self.sideSize.height)
            .rotationEffect(.degrees(9 * sign))
            .offset(x: 60 * sign, y: 8)
            .opacity(0.9)
            .shadow(color: .black.opacity(0.75), radius: 14, y: 10)
    }

    private func ghostSide(_ sign: CGFloat) -> some View {
        RoundedRectangle(cornerRadius: Self.corner)
            .fill(.white.opacity(0.08))
            .frame(width: Self.sideSize.width, height: Self.sideSize.height)
            .rotationEffect(.degrees(9 * sign))
            .offset(x: 60 * sign, y: 8)
    }
}
