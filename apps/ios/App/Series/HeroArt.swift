import SwiftUI

/// The hero's art, the web's shade (Show boards): the sharp backdrop
/// dissolving into a blurred, brightened copy of itself whose glow runs on
/// past the band into the series' ink. Closed a 520 pt band, held tall 720
/// under a top scrim for the bar, open wide the whole first screen with the
/// bottom shade and the left tint behind the words. It runs under the side
/// bar and the status bar.
///
/// Elastic: pulled down past the top, the art stays pinned to the top edge
/// and scales up from it to fill the gap, then rides the scroll view's own
/// rubber band back. Read in `visualEffect`, so nothing polls the offset.
struct HeroArt: View {
    let backdrop: String
    let ink: Color
    /// The band: 520 closed, 720 held tall, the first screen open wide.
    let height: CGFloat

    @Environment(\.pose) private var pose

    var body: some View {
        ZStack(alignment: .top) {
            glow
            sharp
            if pose == .tall {
                // Under the bar's glass at the top (Show · tall).
                LinearGradient(
                    stops: [
                        .init(color: Self.scrim.opacity(0.5), location: 0),
                        .init(color: Self.scrim.opacity(0.3), location: 56 / glowHeight),
                        .init(color: Self.scrim.opacity(0), location: 130 / glowHeight),
                    ],
                    startPoint: .top,
                    endPoint: .bottom
                )
                .frame(height: glowHeight)
            }
            if pose == .wide {
                wideShade
            }
        }
        .frame(height: height, alignment: .top)
        .frame(maxWidth: .infinity)
        .visualEffect { content, proxy in
            let pull = max(0, proxy.frame(in: .scrollView(axis: .vertical)).minY)
            let scale = proxy.size.height > 0 ? 1 + pull / proxy.size.height : 1
            return content
                .scaleEffect(scale, anchor: .top)
                .offset(y: -pull)
        }
        .accessibilityHidden(true)
    }

    private static let scrim = Color(.sRGB, red: 28 / 255, green: 28 / 255, blue: 28 / 255)

    /// The blurred copy: taller than the band closed and tall, so its glow
    /// carries on into the ink below the art.
    private var glowHeight: CGFloat {
        pose == .wide ? height : height + 200
    }

    private var glow: some View {
        Picture(backdrop, .backdrop)
            .frame(height: glowHeight)
            .frame(maxWidth: .infinity)
            .scaleEffect(1.18, anchor: .top)
            .blur(radius: pose == .wide ? 60 : 44, opaque: true)
            .saturation(1.4)
            .colorMultiply(Color(white: 0.62))
            .overlay {
                if pose != .wide {
                    LinearGradient(
                        stops: [
                            .init(color: ink.opacity(0), location: max(0, (glowHeight - 320) / glowHeight)),
                            .init(color: ink.opacity(0.55), location: (glowHeight - 120) / glowHeight),
                            .init(color: ink, location: 1),
                        ],
                        startPoint: .top,
                        endPoint: .bottom
                    )
                }
            }
            .clipped()
            .frame(height: height, alignment: .top)
    }

    private var sharp: some View {
        Picture(backdrop, .backdrop)
            .frame(height: height)
            .frame(maxWidth: .infinity)
            .clipped()
            .mask {
                LinearGradient(
                    stops: pose == .wide
                        ? [.init(color: .black, location: 0.48), .init(color: .black.opacity(0.55), location: 0.72), .init(color: .clear, location: 0.96)]
                        : [.init(color: .black, location: 0.42), .init(color: .black.opacity(0.5), location: 0.64), .init(color: .clear, location: 0.9)],
                    startPoint: .top,
                    endPoint: .bottom
                )
            }
    }

    /// Open wide: the ink rising from the foot, and the left tint behind the
    /// words only (it fades in from 231 to 335 pt down).
    private var wideShade: some View {
        ZStack {
            LinearGradient(
                stops: [.init(color: ink, location: 0), .init(color: ink.opacity(0.5), location: 0.18), .init(color: ink.opacity(0), location: 0.4)],
                startPoint: .bottom,
                endPoint: .top
            )
            LinearGradient(
                stops: [
                    .init(color: ink.opacity(0.78), location: 0),
                    .init(color: ink.opacity(0.6), location: 0.22),
                    .init(color: ink.opacity(0.3), location: 0.44),
                    .init(color: ink.opacity(0), location: 0.66),
                ],
                startPoint: .leading,
                endPoint: .trailing
            )
            .mask {
                LinearGradient(
                    stops: [.init(color: .clear, location: 231 / max(height, 336)), .init(color: .black, location: 335 / max(height, 336))],
                    startPoint: .top,
                    endPoint: .bottom
                )
            }
        }
        .frame(height: height)
    }
}
