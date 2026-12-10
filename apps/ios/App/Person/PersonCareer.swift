import Core
import SwiftUI

/// The web's Career (`CareerTimeline`): the series on one time axis, a bar
/// per series from its first year to its last, broken where a year had no
/// season and thicker with more episodes, the Today (or died) line across,
/// what's still to come in pink, and one row of guest-role ticks. Every
/// position is the server's, in % of the track (`CareerView`); the app
/// only draws. Signed in, each bar is an outline filled for the share the
/// viewer watched, run by run, with its "✓ 62 of 62 watched" beside it.
/// A row opens its series; a long press gives the series' menu.
struct PersonCareer: View {
    let career: PersonPage.Career
    let me: PersonMe?
    let retry: () async -> Void
    let onAll: () -> Void
    let onGuest: () -> Void

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s16) {
            header
            if career.state == .ok, let chart = career.chart {
                VStack(alignment: .leading, spacing: Spacing.s12) {
                    if chart.key {
                        CareerKey(marks: !(me?.credits.isEmpty ?? true))
                    }
                    CareerLane(chart: chart, me: me, onGuest: onGuest)
                }
            } else {
                SectionFailedSlot(title: String(localized: .personCareer), height: 280, retry: retry)
            }
        }
    }

    @ViewBuilder private var header: some View {
        if let all = career.all {
            SectionHeader(verbatim: String(localized: .personCareer), style: .section) {
                SectionLink(text: all, action: onAll)
            }
        } else {
            SectionHeader(title: .personCareer)
        }
    }
}

/// A section's link at the end of its rule ("All 26 ›"): `bodySm` 500
/// white/60, a 44 pt target.
struct SectionLink: View {
    let text: String
    let action: () -> Void

    var body: some View {
        Button(action: action) {
            HStack(spacing: Spacing.s4) {
                Text(verbatim: text)
                    .kitFont(.bodySm, weight: .medium)
                    .monospacedDigit()
                GlyphIcon(glyph: .chevronRight13, size: 13, textStyle: .footnote)
                    .accessibilityHidden(true)
            }
            .foregroundStyle(.white.opacity(0.6))
            .frame(minHeight: 44)
            .contentShape(.rect)
        }
        .buttonStyle(.plain)
    }
}

/// Under the title: Watched · Not watched (signed in, with something
/// watched) · Thicker = more episodes.
private struct CareerKey: View {
    let marks: Bool

    var body: some View {
        FlowLayout(spacing: Spacing.s16, lineSpacing: Spacing.s6) {
            if marks {
                swatch(Capsule().fill(.white.opacity(0.92)), label: .personKeyWatched)
                swatch(Capsule().strokeBorder(.white.opacity(0.42), lineWidth: 1), label: .personKeyNotWatched)
            }
            HStack(spacing: Spacing.iconGap) {
                HStack(alignment: .center, spacing: 3) {
                    ForEach([2.0, 4.0, 6.0], id: \.self) { height in
                        Capsule().fill(.white.opacity(0.6)).frame(width: 10, height: height)
                    }
                }
                Text(.personKeyThicker)
            }
        }
        .kitFont(.meta)
        .foregroundStyle(.white.opacity(0.6))
        .accessibilityElement(children: .combine)
    }

    private func swatch(_ shape: some View, label: LocalizedStringResource) -> some View {
        HStack(spacing: Spacing.iconGap) {
            shape.frame(width: 16, height: 6)
            Text(label)
        }
    }
}

/// The chart on its lane: the axis, a row per series, what's to come, the
/// guest roles. Closed and held tall the web's phone form (104 pt labels,
/// name over years, 52 pt rows, 20-year ticks); open wide its desktop form
/// with the years beside the name (no hover on iOS) on 44 pt rows, 10-year
/// ticks and the decade lines.
private struct CareerLane: View {
    let chart: PersonPage.Chart
    let me: PersonMe?
    let onGuest: () -> Void

    @Environment(\.pose) private var pose

    var body: some View {
        let wide = pose == .wide
        let geometry = CareerGeometry(wide: wide)
        VStack(alignment: .leading, spacing: 0) {
            CareerAxis(ticks: wide ? chart.axis.wide : chart.axis.phone, marker: chart.marker, geometry: geometry)
            VStack(alignment: .leading, spacing: 0) {
                ForEach(chart.rows) { row in
                    CareerRowView(row: row, credit: me?.credit(row.id), signedIn: me != nil, geometry: geometry)
                }
                ForEach(chart.upcoming) { upcoming in
                    CareerUpcomingRow(upcoming: upcoming, geometry: geometry)
                }
            }
            .overlay {
                CareerLines(grid: wide ? chart.grid : [], marker: chart.marker.at, geometry: geometry)
            }
            if let guest = chart.guest {
                Rectangle()
                    .fill(.white.opacity(0.08))
                    .frame(height: 1)
                    .padding(.vertical, Spacing.s8)
                    .accessibilityHidden(true)
                CareerGuestRow(guest: guest, geometry: geometry, action: onGuest)
            }
        }
        .padding(.top, Spacing.s16)
        .padding(.horizontal, Spacing.s16)
        .padding(.bottom, Spacing.s12)
        .laneSurface()
    }
}

/// The chart's words drawn in its canvases: the `caption` token, scaled
/// with the reader's text size.
private enum CareerCaption {
    static func font(typeSize: DynamicTypeSize, legibility: LegibilityWeight?, weight: Font.Weight? = nil) -> Font {
        let spec = KitFont.caption.spec(wide: false)
        return Font(KitFont.uiFont(face: spec.face, size: spec.size, weight: weight ?? spec.weight, textStyle: spec.textStyle, typeSize: typeSize, legibility: legibility))
    }
}

/// The label column and the row height for the pose.
private struct CareerGeometry {
    let wide: Bool
    var label: CGFloat { wide ? 248 : 104 }
    var row: CGFloat { wide ? 44 : 52 }
    let gap: CGFloat = Spacing.s12
}

/// The ticks' years, and the marker's word (Today in white, or Died 2023 at /60).
private struct CareerAxis: View {
    let ticks: [PersonPage.Chart.Tick]
    let marker: PersonPage.Chart.Marker
    let geometry: CareerGeometry

    @Environment(\.redactionReasons) private var redaction
    @Environment(\.dynamicTypeSize) private var typeSize
    @Environment(\.legibilityWeight) private var legibility

    var body: some View {
        HStack(spacing: geometry.gap) {
            Color.clear.frame(width: geometry.label)
            Canvas { context, size in
                guard redaction.isEmpty else { return }
                let font = CareerCaption.font(typeSize: typeSize, legibility: legibility)
                // `Career`: Today at 500 white; a death year at 400 /60.
                let markerFont = CareerCaption.font(typeSize: typeSize, legibility: legibility, weight: marker.died ? nil : .medium)
                let label = context.resolve(Text(verbatim: marker.label).font(markerFont).foregroundStyle(.white.opacity(marker.died ? 0.6 : 1)))
                let labelSize = label.measure(in: size)
                let markerFrame = Self.frame(at: marker.at, width: labelSize.width, in: size.width)
                for tick in ticks {
                    let text = context.resolve(Text(verbatim: tick.label).font(font).foregroundStyle(.white.opacity(0.6)))
                    let width = text.measure(in: size).width
                    let frame = Self.frame(at: tick.at, width: width, in: size.width)
                    // A year under the marker's word gives way to it.
                    if frame.max + Spacing.s4 > markerFrame.min, frame.min < markerFrame.max + Spacing.s4 { continue }
                    context.draw(text, at: CGPoint(x: frame.min, y: size.height / 2), anchor: .leading)
                }
                context.draw(label, at: CGPoint(x: markerFrame.min, y: size.height / 2), anchor: .leading)
            }
            .frame(height: 24)
            .accessibilityHidden(true)
        }
    }

    /// A label centred on its x, kept inside the track.
    private static func frame(at percent: Double, width: CGFloat, in track: CGFloat) -> (min: CGFloat, max: CGFloat) {
        let x = track * percent / 100
        let start = min(max(0, x - width / 2), max(0, track - width))
        return (start, start + width)
    }
}

/// The decade lines open wide (white/5) and the marker's line (white/28),
/// through every row.
private struct CareerLines: View {
    let grid: [Double]
    let marker: Double
    let geometry: CareerGeometry

    var body: some View {
        HStack(spacing: geometry.gap) {
            Color.clear.frame(width: geometry.label)
            Canvas { context, size in
                for at in grid {
                    context.fill(Path(CGRect(x: size.width * at / 100, y: 0, width: 1, height: size.height)), with: .color(.white.opacity(0.05)))
                }
                context.fill(Path(CGRect(x: size.width * marker / 100, y: 0, width: 1, height: size.height)), with: .color(.white.opacity(0.28)))
            }
        }
        .allowsHitTesting(false)
        .accessibilityHidden(true)
    }
}

/// One series: its name and years, its bar. Opens the series; a long press
/// gives its menu.
private struct CareerRowView: View {
    let row: PersonPage.Chart.Row
    let credit: PersonMe.Credit?
    let signedIn: Bool
    let geometry: CareerGeometry

    var body: some View {
        let route = SeriesRoute(id: row.id, source: "person-career")
        NavigationLink(value: route) {
            HStack(spacing: geometry.gap) {
                CareerLabel(name: row.name, detail: row.years, detailColor: .white.opacity(0.6), wide: geometry.wide)
                    .frame(width: geometry.label, alignment: .leading)
                CareerTrack(row: row, credit: credit, signedIn: signedIn)
            }
            .frame(height: geometry.row)
            .contentShape(.rect)
        }
        .buttonStyle(TileButton())
        .seriesZoomSource(route)
        .seriesContextMenu(for: row.id, in: .rect(cornerRadius: 8))
        .accessibilityLabel(Text(verbatim: credit.map { "\(row.label), \($0.row)" } ?? row.label))
    }
}

/// Closed and held tall the name over the years; open wide side by side.
private struct CareerLabel: View {
    let name: String
    let detail: String
    let detailColor: Color
    let wide: Bool

    var body: some View {
        let layout = wide
            ? AnyLayout(HStackLayout(alignment: .firstTextBaseline, spacing: Spacing.s8))
            : AnyLayout(VStackLayout(alignment: .leading, spacing: 1))
        layout {
            Text(verbatim: name)
                .kitFont(.bodySm, weight: .medium)
                .foregroundStyle(.white.opacity(0.8))
                .lineLimit(1)
            Text(verbatim: detail)
                .kitFont(.caption)
                .monospacedDigit()
                .foregroundStyle(detailColor)
                .lineLimit(1)
                .fixedSize()
        }
        .accessibilityHidden(true)
    }
}

/// The bar, run by run: white/26 for everyone; signed in a white/42
/// outline lit white/92 for the share watched, and its caption beside the
/// bar where it fits (the short "✓ 62 of 62" where only that fits).
private struct CareerTrack: View {
    let row: PersonPage.Chart.Row
    let credit: PersonMe.Credit?
    let signedIn: Bool

    @Environment(\.redactionReasons) private var redaction
    @Environment(\.dynamicTypeSize) private var typeSize
    @Environment(\.legibilityWeight) private var legibility

    var body: some View {
        Canvas { context, size in
            let thickness = CGFloat([2, 4, 6][min(2, max(0, row.weight - 1))])
            let y = (size.height - thickness) / 2
            func rect(_ start: Double, _ end: Double) -> CGRect {
                let x = size.width * start / 100
                return CGRect(x: x, y: y, width: max(thickness, size.width * (end - start) / 100), height: thickness)
            }
            if signedIn {
                for run in row.runs {
                    let shape = Path(roundedRect: rect(run.start, run.end), cornerRadius: thickness / 2)
                    if thickness > 2 {
                        context.stroke(shape, with: .color(.white.opacity(0.42)), lineWidth: 1)
                    } else {
                        context.fill(shape, with: .color(.white.opacity(0.42)))
                    }
                }
                for piece in credit?.fill ?? [] where piece.lit {
                    context.fill(Path(roundedRect: rect(piece.start, piece.end), cornerRadius: thickness / 2), with: .color(.white.opacity(0.92)))
                }
            } else {
                for run in row.runs {
                    context.fill(Path(roundedRect: rect(run.start, run.end), cornerRadius: thickness / 2), with: .color(.white.opacity(0.26)))
                }
            }
            if let credit, redaction.isEmpty {
                caption(credit, in: &context, size: size, bar: rect(row.bar.start, row.bar.end))
            }
        }
        .frame(maxWidth: .infinity)
        .accessibilityHidden(true)
    }

    /// "✓ 62 of 62 watched" right of the bar, else left of it; else the
    /// tally alone; else nothing.
    private func caption(_ credit: PersonMe.Credit, in context: inout GraphicsContext, size: CGSize, bar: CGRect) {
        let font = CareerCaption.font(typeSize: typeSize, legibility: legibility)
        let gap: CGFloat = 6
        for words in [credit.count, credit.tally] {
            let text = context.resolve(Text(verbatim: "✓ \(words)").font(font).foregroundStyle(.white.opacity(0.8)))
            let width = text.measure(in: size).width + 12
            let x: CGFloat
            if bar.maxX + gap + width <= size.width {
                x = bar.maxX + gap
            } else if bar.minX - gap - width >= 0 {
                x = bar.minX - gap - width
            } else {
                continue
            }
            let chip = CGRect(x: x, y: (size.height - 18) / 2, width: width, height: 18)
            context.fill(Path(roundedRect: chip, cornerRadius: 6), with: .color(Color(.sRGB, red: 0x16 / 255, green: 0x1B / 255, blue: 0x1C / 255)))
            context.draw(text, at: CGPoint(x: chip.midX, y: chip.midY))
            return
        }
    }
}

/// A series still to come: the name over "In development" or its date in
/// pink, a pink bar fading out past Today.
private struct CareerUpcomingRow: View {
    let upcoming: PersonPage.Chart.Upcoming
    let geometry: CareerGeometry

    var body: some View {
        let route = SeriesRoute(id: upcoming.id, source: "person-career", hasAired: false)
        NavigationLink(value: route) {
            HStack(spacing: geometry.gap) {
                CareerLabel(name: upcoming.name, detail: upcoming.when, detailColor: .pinkLight, wide: geometry.wide)
                    .frame(width: geometry.label, alignment: .leading)
                Canvas { context, size in
                    let start = size.width * upcoming.bar.start / 100
                    let end = max(start + 8, size.width * upcoming.bar.end / 100)
                    let bar = CGRect(x: start, y: (size.height - 4) / 2, width: end - start, height: 4)
                    context.fill(
                        Path(roundedRect: bar, cornerRadius: 2),
                        with: .linearGradient(
                            Gradient(colors: [.pinkLight, .pinkLight.opacity(0)]),
                            startPoint: CGPoint(x: bar.minX, y: 0),
                            endPoint: CGPoint(x: bar.maxX, y: 0)
                        )
                    )
                }
                .accessibilityHidden(true)
            }
            .frame(height: geometry.row)
            .contentShape(.rect)
        }
        .buttonStyle(TileButton())
        .seriesZoomSource(route)
        .seriesContextMenu(for: upcoming.id, in: .rect(cornerRadius: 8))
        .accessibilityLabel(Text(verbatim: upcoming.label))
    }
}

/// "Guest roles" with their count and years, a tick per one-off role;
/// it shows them in Series.
private struct CareerGuestRow: View {
    let guest: PersonPage.Chart.Guest
    let geometry: CareerGeometry
    let action: () -> Void

    var body: some View {
        Button(action: action) {
            HStack(spacing: geometry.gap) {
                CareerLabel(
                    name: String(localized: .personGuestRoles),
                    detail: "\(guest.count), \(guest.years)",
                    detailColor: .white.opacity(0.6),
                    wide: geometry.wide
                )
                .frame(width: geometry.label, alignment: .leading)
                Canvas { context, size in
                    for at in guest.ticks {
                        let x = min(size.width - 1.5, size.width * at / 100)
                        context.fill(Path(roundedRect: CGRect(x: x, y: (size.height - 10) / 2, width: 1.5, height: 10), cornerRadius: 0.75), with: .color(.white.opacity(0.4)))
                    }
                }
                .accessibilityHidden(true)
            }
            .frame(height: geometry.row)
            .contentShape(.rect)
        }
        .buttonStyle(TileButton())
        .accessibilityLabel(Text(verbatim: guest.label))
    }
}
