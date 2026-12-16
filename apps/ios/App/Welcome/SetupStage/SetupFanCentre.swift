import SwiftUI

/// The fan's front poster: watching, it carries the episode code and a
/// progress line, rimmed cyan; watched, a tick, rimmed white.
struct SetupFanCentre: View {
    let poster: String
    let mode: SetupPosterFan.Mode
    let code: String

    var body: some View {
        let size = SetupPosterFan.centreSize
        let corner = SetupPosterFan.corner
        ZStack {
            Picture(poster, .poster, radius: corner, title: "")
                .frame(width: size.width, height: size.height)

            if mode == .watching {
                watchingMarks
            } else {
                VStack {
                    HStack {
                        Spacer(minLength: 0)
                        SetupCheckBadge(diameter: 22, glyphSize: 11, fill: .white, glyph: Color(.ink))
                    }
                    Spacer(minLength: 0)
                }
                .padding(7)
            }
        }
        .frame(width: size.width, height: size.height)
        .clipShape(RoundedRectangle(cornerRadius: corner))
        .overlay {
            RoundedRectangle(cornerRadius: corner)
                .strokeBorder(
                    mode == .watching ? Color.cyan.opacity(0.42) : .white.opacity(0.22),
                    lineWidth: 1
                )
        }
        .shadow(color: .black.opacity(0.85), radius: 18, y: 12)
    }

    /// The episode code top leading and the progress line at the foot.
    private var watchingMarks: some View {
        VStack {
            HStack {
                Text(verbatim: code)
                    .font(.system(size: 9.5, weight: .bold))
                    .foregroundStyle(Color.cyan)
                    .padding(.horizontal, 6)
                    .padding(.vertical, 3)
                    .background(Color(.groundDeep).opacity(0.82), in: RoundedRectangle(cornerRadius: 6))
                    .overlay {
                        RoundedRectangle(cornerRadius: 6)
                            .strokeBorder(Color.cyan.opacity(0.35), lineWidth: 1)
                    }
                Spacer(minLength: 0)
            }
            Spacer(minLength: 0)
            Capsule()
                .fill(.white.opacity(0.22))
                .frame(height: 3)
                .overlay(alignment: .leading) {
                    Capsule()
                        .fill(Color.cyan)
                        .frame(width: 48)
                }
        }
        .padding(7)
    }
}
