import Core
import SwiftUI

/// A first sync's own edge on Home (spec §1.5): the pass's ground at 16,
/// its logo tile (36), line 1 (`bodySm`, white/85; a running dot while it
/// runs, a tick once done), then the series landed so far (32 × 48, −10
/// apart, ringed in the ground) and the count line, which rolls. A
/// chevron at the end; pressing it opens the pass in Connected apps.
struct HomeSyncStrip: View {
    let strip: HomeMe.SyncStrip
    let onOpen: () -> Void

    @Environment(\.dynamicTypeSize) private var typeSize
    @Environment(\.legibilityWeight) private var legibility
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    var body: some View {
        let look = PassLook(strip.colours)
        Button(action: onOpen) {
            HStack(alignment: .top, spacing: Spacing.s12) {
                ServiceLogo(logo: strip.logo, name: "", size: 36, cornerRadius: 10)
                VStack(alignment: .leading, spacing: Spacing.s6) {
                    HStack(spacing: Spacing.s8) {
                        mark
                        Text(strip.title.attributed(typeSize: typeSize, legibility: legibility))
                            .kitFont(.bodySm)
                            .foregroundStyle(.white.opacity(0.85))
                            .lineLimit(1)
                        Spacer(minLength: 0)
                        // In the title's row only (the frames' `w9`, `w10`):
                        // the line under it runs to the strip's edge
                        GlyphIcon(glyph: .chevronRight16, size: 14)
                            .foregroundStyle(.white.opacity(0.4))
                            .frame(width: 14)
                    }
                    .frame(height: 36)
                    HStack(spacing: Spacing.s12) {
                        if !strip.posters.isEmpty { posters(ground: look.ground) }
                        Text(strip.line.attributed(typeSize: typeSize, legibility: legibility))
                            .kitFont(.bodySm)
                            .foregroundStyle(.white.opacity(0.85))
                            .lineLimit(1)
                            .contentTransition(reduceMotion ? .identity : .numericText(value: Double(strip.count)))
                            .animation(.timingCurve(0.2, 0.9, 0.25, 1, duration: 0.32), value: strip.count)
                    }
                    .frame(height: 48, alignment: .leading)
                }
                .frame(maxWidth: .infinity, alignment: .leading)
            }
            .padding(EdgeInsets(top: 12, leading: 14, bottom: 14, trailing: 12))
            .background { PassGround(look: look, rim: 0.12, strip: true) }
            .background {
                // 0 10 24 −14 black/80
                RoundedRectangle(cornerRadius: 16, style: .continuous)
                    .fill(.black)
                    .padding(14)
                    .shadow(color: .black.opacity(0.8), radius: 12, y: 10)
            }
            .contentShape(.rect(cornerRadius: 16))
        }
        .buttonStyle(PassPress(scale: 0.98))
        .accessibilityElement(children: .combine)
        .recordsSnapshotFrame("home-sync-strip")
    }

    @ViewBuilder
    private var mark: some View {
        switch strip.kind {
        case .firstDone:
            GlyphIcon(glyph: .check16, size: 14).foregroundStyle(.white)
        case .running, .unknown:
            StatusDot(kind: .running)
        }
    }

    private func posters(ground: Color) -> some View {
        HStack(spacing: -10) {
            ForEach(strip.posters.prefix(4)) { poster in
                Picture(poster.poster ?? "", .poster, radius: 4, title: poster.title)
                    .frame(width: 32, height: 48)
                    // The missing-art placeholder lays out wider than 32:
                    // held to the poster's own box
                    .clipShape(.rect(cornerRadius: 4))
                    .overlay { RoundedRectangle(cornerRadius: 4).strokeBorder(ground, lineWidth: 1.5) }
                    .transition(.passArrival)
            }
        }
        .accessibilityHidden(true)
    }
}
