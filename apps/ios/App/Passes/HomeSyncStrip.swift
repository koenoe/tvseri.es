import Core
import SwiftUI

/// A first sync's own edge on Home (spec §1.5): the pass's ground at 16,
/// its logo tile (36), line 1 (`bodySm`, white/85; a running dot while it
/// runs, a tick once done), then the series landed so far (32 × 48, −10
/// apart, ringed in the ground) and the count line, which rolls. A
/// chevron at the end, or once done its × (owner, 30 Dec); pressing the
/// strip opens the pass in Connected apps.
struct HomeSyncStrip: View {
    let strip: HomeMe.SyncStrip
    let onOpen: () -> Void

    @Environment(\.dynamicTypeSize) private var typeSize
    @Environment(\.legibilityWeight) private var legibility
    @Environment(\.today) private var today
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @Environment(\.toastCenter) private var toast
    @Environment(AppModel.self) private var model
    @State private var width: CGFloat = 0

    /// A small phone shows fewer, so the count beside them stays whole (the
    /// web's 360 and 390, less its page margins)
    private var posterCount: Int { width == 0 || width >= 390 - 2 * Spacing.s20 ? 4 : width >= 360 - 2 * Spacing.s20 ? 3 : 2 }

    var body: some View {
        let look = PassLook(strip.colours)
        Button(action: onOpen) {
            HStack(alignment: .top, spacing: Spacing.s12) {
                ServiceLogo(logo: strip.logo, name: "", size: 36, cornerRadius: 10)
                VStack(alignment: .leading, spacing: Spacing.s6) {
                    // Two lines of 18 fill the logo's 36: a title that wraps
                    // leaves the strip its 116, larger type makes it taller
                    HStack(alignment: .top, spacing: Spacing.s8) {
                        mark.frame(height: lineBox)
                        Text(strip.title.attributed(typeSize: typeSize, legibility: legibility, now: today))
                            .kitFont(.bodySm, lineHeight: 18)
                            .foregroundStyle(.white.opacity(0.85))
                            .fixedSize(horizontal: false, vertical: true)
                            .recordsSnapshotFrame("home-sync-title")
                        Spacer(minLength: 0)
                        // In the title's row only (the frames' `w9`, `w10`):
                        // the line under it runs to the strip's edge.
                        // Once done the × has its place, over the strip.
                        GlyphIcon(glyph: .chevronRight16, size: 14)
                            .foregroundStyle(.white.opacity(0.4))
                            .opacity(closes ? 0 : 1)
                            .frame(width: 14, height: lineBox)
                    }
                    .frame(minHeight: 36)
                    secondLine {
                        if !strip.posters.isEmpty { posters(ground: look.ground) }
                        Text(strip.line.attributed(typeSize: typeSize, legibility: legibility, now: today))
                            .kitFont(.meta)
                            .foregroundStyle(.white.opacity(0.85))
                            .fixedSize(horizontal: false, vertical: true)
                            .recordsSnapshotFrame("home-sync-line")
                            .contentTransition(reduceMotion ? .identity : .numericText(value: Double(strip.count)))
                            .animation(.timingCurve(0.2, 0.9, 0.25, 1, duration: 0.32), value: strip.count)
                    }
                    .frame(minHeight: 48, alignment: .leading)
                }
                .frame(maxWidth: .infinity, alignment: .leading)
            }
            .padding(EdgeInsets(top: 12, leading: 14, bottom: 14, trailing: 12))
            .background { PassGround(look: look, strip: true) }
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
        .onGeometryChange(for: CGFloat.self) { $0.size.width } action: { width = $0 }
        .overlay(alignment: .topTrailing) {
            if closes {
                // Its glyph where the chevron's was: 19 in from the edge,
                // on the title's first line
                SetupCloseButton(label: String(localized: .close), action: close)
                    .padding(.top, 12 + (lineBox - 28) / 2)
                    .padding(.trailing, 5)
            }
        }
    }

    private var closes: Bool { strip.kind == .firstDone }

    /// It leaves as Finish setting up does, for good
    private func close() {
        withAnimation(reduceMotion ? nil : PassMotion.move) { model.homeViewer.closedStrip = strip }
        Task {
            if await !model.closeFirstSync(strip) { toast?.show(String(localized: .saveFailed), isError: true) }
        }
    }

    private var lineBox: CGFloat { KitFont.bodySm.lineBox(wide: false, lineHeight: 18, typeSize: typeSize) }

    /// The largest type has the count under the posters
    private var secondLine: AnyLayout {
        typeSize.isAccessibilitySize ? AnyLayout(VStackLayout(alignment: .leading, spacing: Spacing.s6)) : AnyLayout(HStackLayout(spacing: Spacing.s12))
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
            ForEach(Array(strip.posters.prefix(posterCount).enumerated()), id: \.element.id) { index, poster in
                Picture(poster.poster ?? "", .poster, radius: 4)
                    .frame(width: 32, height: 48)
                    // The missing-art placeholder lays out wider than 32:
                    // held to the poster's own box
                    .clipShape(.rect(cornerRadius: 4))
                    .overlay { RoundedRectangle(cornerRadius: 4).strokeBorder(ground, lineWidth: 1.5) }
                    // The newest on top
                    .zIndex(Double(-index))
                    .transition(.passArrival)
            }
        }
        .accessibilityHidden(true)
    }
}
